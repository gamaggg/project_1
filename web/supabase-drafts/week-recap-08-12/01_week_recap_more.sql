-- «Неделя в городе», новые экраны (08.12.2026): карта недели, гонка, сектор недели подробно,
-- битва за сектор, кланы, недельный рейтинг рядом с игроком. get_city_week_recap получает ключ «more».
-- Сигнатура и DEFAULT'ы get_city_week_recap прежние (CREATE OR REPLACE, без DROP), права не трогаются.
-- Откат: 01_week_recap_more_ROLLBACK.sql.
begin;

-- Extra blocks of «Неделя в городе» (08.12.2026): map, race, sector details, battle, clans, board.
-- Pure read; same filters as get_city_week_recap (blocked players are left out).
create or replace function public._city_week_recap_more(p_city text, p_from timestamptz, p_to timestamptz, p_me uuid)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  with pfx as (select public._city_prefix(p_city) v, public._city_tz(p_city) tz),
  wk as (
    select c.id, c.user_id, c.territory_id, c.species, c.length_cm, c.caught_at
    from public.catches c
    join public.profiles p on p.id = c.user_id and not coalesce(p.is_blocked, false), pfx
    where left(c.territory_id, 1) = pfx.v and c.caught_at >= p_from and c.caught_at < p_to
  ),
  claims as (
    select a.user_id, a.territory_id, a.created_at, a.previous_owner_id, a.catch_id
    from public.activity_log a
    join public.profiles p on p.id = a.user_id and not coalesce(p.is_blocked, false), pfx
    where a.kind = 'claim' and left(a.territory_id, 1) = pfx.v and a.created_at >= p_from and a.created_at < p_to
  ),
  clan_of as (
    -- Current members of the city's clans (a player can be in one clan per city).
    select m.user_id, c.id as clan_id, c.name from public.clan_members m join public.clans c on c.id = m.clan_id
    where m.left_at is null and c.disbanded_at is null and c.city = p_city
  ),
  top_sector as (
    select territory_id from wk group by territory_id order by count(*) desc, max(caught_at) desc limit 1
  ),
  battle_sector as (
    select territory_id from claims group by territory_id having count(*) >= 2 order by count(*) desc, max(created_at) desc limit 1
  ),
  rated as (
    select p.id as user_id, p.display_name as name, coalesce(s.cnt, 0)::int as sectors, coalesce(c.cnt, 0)::int as catches,
           row_number() over (order by coalesce(s.cnt, 0) desc, coalesce(c.cnt, 0) desc, p.created_at asc)::int as rnk
    from public.profiles p
    left join public._weekly_sector_counts(p_from, p_to, (select v from pfx)) s on s.uid = p.id
    left join (select user_id as uid, count(*) as cnt from wk group by user_id) c on c.uid = p.id
    where coalesce(s.cnt, 0) > 0 or coalesce(c.cnt, 0) > 0
  ),
  held as (
    select o.clan_id, o.name, count(*) as sectors, count(distinct t.owner_id) as players
    from public.territories t join clan_of o on o.user_id = t.owner_id, pfx
    where left(t.id, 1) = pfx.v and not coalesce(t.is_deleted, false)
    group by o.clan_id, o.name
  ),
  moves as (
    -- Captures between clans this week (a capture inside one clan changes nothing for the clan).
    select w.clan_id as won_by, l.clan_id as lost_by
    from claims a left join clan_of w on w.user_id = a.user_id left join clan_of l on l.user_id = a.previous_owner_id
    where w.clan_id is distinct from l.clan_id
  )
  select jsonb_build_object(
    'map', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.territory_id, 'n', x.n, 'lat', t.lat, 'lng', t.lng,
                                          'claimed', exists (select 1 from claims c where c.territory_id = x.territory_id)) order by x.n desc)
      from (select territory_id, count(*) as n from wk group by territory_id order by count(*) desc limit 40) x
      join public.territories t on t.id = x.territory_id
    ), '[]'::jsonb),
    'race', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', u.user_id, 'name', p.display_name, 'avatar_url', p.avatar_url, 'days',
               (select jsonb_agg(coalesce(d.n, 0) order by g.d) from generate_series(1, 7) g(d)
                left join (select extract(isodow from w.caught_at at time zone (select tz from pfx))::int as dw, count(*)::int as n
                           from wk w where w.user_id = u.user_id group by 1) d on d.dw = g.d)) order by u.n desc, u.first_at)
      from (select user_id, count(*) as n, min(caught_at) as first_at from wk group by user_id order by count(*) desc, min(caught_at) limit 3) u
      join public.profiles p on p.id = u.user_id
    ), '[]'::jsonb),
    'sector_more', (
      select jsonb_build_object(
        'lat', t.lat, 'lng', t.lng,
        'anglers', (select count(distinct user_id) from wk where territory_id = t.id),
        'species', (select count(distinct species) from wk where territory_id = t.id),
        'top_species', (select jsonb_build_object('name', coalesce(s.name, w.species), 'n', count(*)) from wk w left join public.species s on s.key = w.species
                        where w.territory_id = t.id group by w.species, s.name order by count(*) desc, w.species limit 1),
        'top_angler', (select jsonb_build_object('name', p.display_name, 'n', count(*)) from wk w join public.profiles p on p.id = w.user_id
                       where w.territory_id = t.id group by p.id, p.display_name order by count(*) desc, min(w.caught_at) limit 1),
        'owner', (select jsonb_build_object('name', p.display_name, 'avatar_url', p.avatar_url, 'clan', (select name from clan_of where user_id = p.id))
                  from public.profiles p where p.id = t.owner_id)
      ) from public.territories t where t.id = (select territory_id from top_sector)
    ),
    'battle', (
      select jsonb_build_object('territory_id', t.id, 'lat', t.lat, 'lng', t.lng, 'events', (
        select jsonb_agg(jsonb_build_object('at', a.created_at, 'local', to_char(a.created_at at time zone (select tz from pfx), 'YYYY-MM-DD"T"HH24:MI'), 'name', p.display_name, 'avatar_url', p.avatar_url,
                                            'clan', (select name from clan_of where user_id = a.user_id),
                                            'prev_name', pp.display_name, 'prev_clan', (select name from clan_of where user_id = a.previous_owner_id),
                                            'species', s.name, 'length_cm', k.length_cm) order by a.created_at)
        from claims a join public.profiles p on p.id = a.user_id
        left join public.profiles pp on pp.id = a.previous_owner_id
        left join public.catches k on k.id = a.catch_id left join public.species s on s.key = k.species
        where a.territory_id = t.id))
      from public.territories t where t.id = (select territory_id from battle_sector)
    ),
    'clans', coalesce((
      select jsonb_agg(jsonb_build_object('name', h.name, 'sectors', h.sectors, 'players', h.players,
                                          'won', (select count(*) from moves m where m.won_by = h.clan_id),
                                          'lost', (select count(*) from moves m where m.lost_by = h.clan_id)) order by h.sectors desc, h.name)
      from held h
    ), '[]'::jsonb),
    'species_total', (select count(distinct species) from wk),
    'species_rest', coalesce((
      select jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name)
      from (select coalesce(s.name, w.species) as name, w.species, count(*) as n from wk w left join public.species s on s.key = w.species
            group by w.species, s.name order by count(*) desc, w.species offset 3) x
    ), '[]'::jsonb),
    'sized', (select count(*) from wk where length_cm is not null),
    'avg_len', (select round(avg(length_cm)) from wk),
    'board', coalesce((
      select jsonb_agg(jsonb_build_object('place', r.rnk, 'name', r.name, 'sectors', r.sectors, 'catches', r.catches, 'me', r.user_id = p_me) order by r.rnk)
      from rated r where r.rnk <= 3 or r.user_id = p_me
    ), '[]'::jsonb)
  )
$$;

revoke all on function public._city_week_recap_more(text, timestamptz, timestamptz, uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_city_week_recap(p_city text, p_week_offset integer DEFAULT 1, p_user uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_prefix text := public._city_prefix(p_city);
  v_tz text := public._city_tz(p_city);
  v_offset integer := least(greatest(coalesce(p_week_offset, 1), 0), 8);
  v_week date := date_trunc('week', now() at time zone v_tz)::date - 7 * v_offset;
  v_from timestamptz := v_week::timestamp at time zone v_tz;
  v_to timestamptz := (v_week + 7)::timestamp at time zone v_tz;
  v_prev_from timestamptz := (v_week - 7)::timestamp at time zone v_tz;
  v_me uuid := case when auth.role() = 'service_role' then p_user else auth.uid() end;
begin
  if auth.uid() is null and auth.role() is distinct from 'service_role' then
    raise exception 'not authenticated';
  end if;
  return (
    with wk as (
      select c.id, c.user_id, c.territory_id, c.species, c.length_cm, c.weight_kg, c.photo_url, c.caught_at
      from public.catches c
      join public.profiles p on p.id = c.user_id and not coalesce(p.is_blocked, false)
      where left(c.territory_id, 1) = v_prefix and c.caught_at >= v_from and c.caught_at < v_to
    ),
    prev as (
      select c.user_id
      from public.catches c
      join public.profiles p on p.id = c.user_id and not coalesce(p.is_blocked, false)
      where left(c.territory_id, 1) = v_prefix and c.caught_at >= v_prev_from and c.caught_at < v_from
    ),
    claims as (
      select a.user_id, a.territory_id, a.created_at
      from public.activity_log a
      join public.profiles p on p.id = a.user_id and not coalesce(p.is_blocked, false)
      where a.kind = 'claim' and left(a.territory_id, 1) = v_prefix and a.created_at >= v_from and a.created_at < v_to
    ),
    rated as (
      -- The weekly rating as the app shows it (get_weekly_leaderboard):
      -- sectors of the week, then catches, then the older account.
      select p.id as user_id, coalesce(s.cnt, 0)::int as sectors,
             row_number() over (order by coalesce(s.cnt, 0) desc, coalesce(c.cnt, 0) desc, p.created_at asc)::int as rnk
      from public.profiles p
      left join public._weekly_sector_counts(v_from, v_to, v_prefix) s on s.uid = p.id
      left join (select k.user_id as uid, count(*) as cnt from public.catches k
                 where left(k.territory_id, 1) = v_prefix and k.caught_at >= v_from and k.caught_at < v_to
                 group by k.user_id) c on c.uid = p.id
      where coalesce(s.cnt, 0) > 0 or coalesce(c.cnt, 0) > 0
    ),
    per_user as (
      select user_id, count(*) as n, min(caught_at) as first_at,
             dense_rank() over (order by count(*) desc) as place
      from wk group by user_id
    )
    select jsonb_build_object(
      'week_start', v_week,
      'week_end', v_week + 6,
      'catches', (select count(*) from wk),
      'anglers', (select count(distinct user_id) from wk),
      'captures', (select count(*) from claims),
      'new_players', (select count(*) from public.profiles p where p.city = p_city and p.created_at >= v_from and p.created_at < v_to),
      'prev', jsonb_build_object(
        'catches', (select count(*) from prev),
        'anglers', (select count(distinct user_id) from prev),
        'captures', (select count(*) from public.activity_log a
                     join public.profiles p on p.id = a.user_id and not coalesce(p.is_blocked, false)
                     where a.kind = 'claim' and left(a.territory_id, 1) = v_prefix and a.created_at >= v_prev_from and a.created_at < v_from)
      ),
      'top_species', coalesce((
        select jsonb_agg(jsonb_build_object('key', x.species, 'name', s.name, 'count', x.n, 'photo_url', x.photo) order by x.n desc, x.species)
        from (select w.species, count(*) as n,
                     (select w2.photo_url from wk w2 where w2.species = w.species
                      order by w2.length_cm desc nulls last, w2.weight_kg desc nulls last, w2.caught_at desc limit 1) as photo
              from wk w group by w.species order by count(*) desc, w.species limit 3) x
        left join public.species s on s.key = x.species
      ), '[]'::jsonb),
      'trophy', (
        select jsonb_build_object('catch_id', w.id, 'species', s.name, 'length_cm', w.length_cm, 'weight_kg', w.weight_kg,
                                  'photo_url', w.photo_url, 'territory_id', w.territory_id,
                                  'user_id', w.user_id, 'name', p.display_name, 'avatar_url', p.avatar_url)
        from wk w join public.profiles p on p.id = w.user_id left join public.species s on s.key = w.species
        where w.length_cm is not null or w.weight_kg is not null
        order by w.length_cm desc nulls last, w.weight_kg desc nulls last, w.caught_at asc
        limit 1
      ),
      'angler', (
        select jsonb_build_object('user_id', u.user_id, 'name', p.display_name, 'avatar_url', p.avatar_url, 'catches', u.n,
                                  'captures', coalesce((select r.sectors from rated r where r.user_id = u.user_id), 0))
        from per_user u join public.profiles p on p.id = u.user_id
        order by u.n desc, coalesce((select r.sectors from rated r where r.user_id = u.user_id), 0) desc, u.first_at asc limit 1
      ),
      'sector', (
        select jsonb_build_object('territory_id', x.territory_id, 'catches', x.n, 'kind', t.kind)
        from (select territory_id, count(*) as n, max(caught_at) as last_at from wk group by territory_id order by count(*) desc, max(caught_at) desc limit 1) x
        left join public.territories t on t.id = x.territory_id
      ),
      'contested', (
        select jsonb_build_object('territory_id', x.territory_id, 'changes', x.n)
        from (select territory_id, count(*) as n from claims group by territory_id having count(*) >= 2 order by count(*) desc, max(created_at) desc limit 1) x
      ),
      'hours', (select jsonb_agg(coalesce(h.n, 0) order by g.h)
                from generate_series(0, 23) g(h)
                left join (select extract(hour from caught_at at time zone v_tz)::int as hr, count(*)::int as n from wk group by 1) h on h.hr = g.h),
      'weekdays', (select jsonb_agg(coalesce(d.n, 0) order by g.d)
                   from generate_series(1, 7) g(d)
                   left join (select extract(isodow from caught_at at time zone v_tz)::int as dw, count(*)::int as n from wk group by 1) d on d.dw = g.d),
      'me', case when v_me is null then null else jsonb_build_object(
        'catches', (select count(*) from wk where user_id = v_me),
        'captures', coalesce((select r.sectors from rated r where r.user_id = v_me), 0),
        'species', (select count(distinct species) from wk where user_id = v_me),
        'place', (select r.rnk from rated r where r.user_id = v_me),
        'best', (select jsonb_build_object('species', s.name, 'length_cm', w.length_cm, 'weight_kg', w.weight_kg, 'photo_url', w.photo_url)
                 from wk w left join public.species s on s.key = w.species
                 where w.user_id = v_me
                 order by w.length_cm desc nulls last, w.weight_kg desc nulls last, w.caught_at desc limit 1),
        'name', (select display_name from public.profiles where id = v_me),
        'avatar_url', (select avatar_url from public.profiles where id = v_me)
      ) end
    )
  ) || jsonb_build_object('more', public._city_week_recap_more(p_city, v_from, v_to, v_me));
end;
$function$;

commit;

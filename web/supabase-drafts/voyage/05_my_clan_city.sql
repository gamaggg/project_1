-- 05. «Кругосветка»: свой клан = клан города из профиля (18.12.2026).
-- Было: первый попавшийся клан игрока (limit 1), и у состоящего в кланах двух городов показывался чужой.
-- create or replace: права на функцию (authenticated EXECUTE) сохраняются, аргументов нет.

create or replace function public.get_world_voyage()
 returns jsonb language sql stable security definer set search_path to 'public'
as $$
  with mine as (
    -- Клан города из профиля, как во всём приложении (игрок может состоять в кланах разных городов).
    select clan_id from public._my_clan_membership(auth.uid())
  ),
  clans as (
    select c.id, c.name, c.city, c.crest, c.trophies,
      (select e.frame from public.clan_equipped e where e.clan_id = c.id) as frame,
      (select count(*) from public.clan_members m where m.clan_id = c.id and m.left_at is null)::int as members,
      k.total_km, k.month_km, k.month,
      l.league, g.grp
    from public.clans c cross join lateral public._voyage_clan_km(c.id) k
    left join public.voyage_month_leagues l on l.clan_id = c.id and l.month = k.month
    left join public.voyage_month_groups g on g.month = k.month and g.league = coalesce(l.league, public._voyage_league(c.trophies))
    where c.disbanded_at is null
      and exists (select 1 from public.clan_members m where m.clan_id = c.id and m.left_at is null)
  ),
  cur as (select max(month) as month from clans),
  last as (select max(month) as month from public.voyage_seasons)
  select jsonb_build_object(
    'month', (select month from cur),
    'ends', public._voyage_month_end((select month from cur)),
    'ring_km', (select ring_km from public.voyage_config where id = 1),
    'my_clan_id', (select clan_id from mine),
    -- До какого дня свой клан носит рамку «Кругосветка» (карточка в магазине клана), иначе null.
    'frame_until', (select f.until from public.voyage_frames f where f.clan_id = (select clan_id from mine) and f.until > now()),
    'clans', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'city', city, 'crest', crest, 'frame', frame,
        'trophies', trophies, 'members', members, 'total_km', total_km, 'month_km', month_km, 'league', league, 'group', grp)
        order by month_km desc, trophies desc, id) from clans), '[]'::jsonb),
    'last', (select jsonb_build_object(
        'month', l.month,
        'city', (select jsonb_build_object('city', city, 'km', km) from public.voyage_city_months where month = l.month and place = 1),
        'clans', (select jsonb_agg(jsonb_build_object('clan_id', v.clan_id, 'world_place', v.world_place, 'grp', v.grp, 'group_place', v.group_place, 'km', v.km, 'trophies', v.trophies) order by v.world_place)
                  from public.voyage_months v where v.month = l.month and (v.trophies > 0 or v.clan_id = (select clan_id from mine))))
      from last l where l.month is not null)
  );
$$;

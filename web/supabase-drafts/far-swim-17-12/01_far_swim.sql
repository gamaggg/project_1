-- 17.12.2026 · Битва кланов 2.0, город: «Дальний заплыв» (docs/50 Эксплуатация/Битва кланов 2.0 — предложение.md).
-- С недели 21.12.2026 (граница — 17.12 00:00 UTC: все недели 14.12 начались раньше, все недели 21.12 — позже):
--   * без записи и состава: в битве все кланы города и все их участники (как до 19.10: _clan_war_mode = false);
--   * финиша нет, места по метрам (кто дальше уплыл); finish = 1000 (последний буй) только для рисования;
--   * буи 300 / 600 / 1000 м: 100 / +100 / +150 монет; 600 м — прежние «доплыли» (10 трофеев, 40 опыта клану);
--   * места 120 / 60 / 30, если в городе 2+ клана с метрами; клан с 0 м есть в итогах со своим местом, но без наград за место;
--   * монеты всем в клане на момент итогов, кто за неделю поймал хотя бы одну рыбу (без порога «10 м»);
--   * уведомление «прошли буй N м» (тот же вид clan_race_finished, payload.buoy), «вас обогнали» — всем в клане с метрами.
-- Недели до 21.12 считаются как раньше: ветки старого режима не тронуты.
-- Если применяем после 20.12 — граница в _clan_far_mode сдвигается на следующую неделю.
set local lock_timeout = '3s';

create or replace function public._clan_far_mode(p_week_start timestamptz)
returns boolean language sql immutable as $$
  select p_week_start >= timestamptz '2026-12-17 00:00:00+00'
$$;

create or replace function public._clan_war_mode(p_week_start timestamptz)
returns boolean language sql immutable as $$
  select p_week_start >= timestamptz '2026-10-18 20:00:00+00' and not public._clan_far_mode(p_week_start)
$$;

-- Монеты буёв, пройденных к N метрам.
create or replace function public._clan_buoy_coins(p_meters int)
returns int language sql immutable as $$
  select (case when p_meters >= 300 then 100 else 0 end)
       + (case when p_meters >= 600 then 100 else 0 end)
       + (case when p_meters >= 1000 then 150 else 0 end)
$$;

-- Последний пройденный буй (0, 300, 600, 1000).
create or replace function public._clan_buoy_at(p_meters int)
returns int language sql immutable as $$
  select case when p_meters >= 1000 then 1000 when p_meters >= 600 then 600 when p_meters >= 300 then 300 else 0 end
$$;

-- Какой буй уже объявлен клану на этой неделе (clan_race_tick).
alter table public.clan_weeks add column if not exists race_buoy int not null default 0;

create or replace function public._clan_race_state(p_clan_id bigint, p_week_start timestamp with time zone)
 returns table(meters integer, finish integer, finished_at timestamp with time zone, members integer)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with c as (select cl.city from public.clans cl where cl.id = p_clan_id),
  m as (
    select
      case when public._clan_war_mode(p_week_start)
        then (select greatest(3, count(*))::int from public.clan_wars w join public.clan_war_members wm on wm.war_id = w.id
              where w.clan_id = p_clan_id and w.week_start = p_week_start)
        else (select greatest(3, count(*))::int from public.clan_members cm where cm.clan_id = p_clan_id and cm.left_at is null)
      end as n,
      case when public._clan_war_mode(p_week_start)
        then (select count(*)::int from public.clan_wars w join public.clan_war_members wm on wm.war_id = w.id
              where w.clan_id = p_clan_id and w.week_start = p_week_start)
        else (select count(*)::int from public.clan_members cm where cm.clan_id = p_clan_id and cm.left_at is null)
      end as real_n
  ),
  ev as (
    select e.user_id, e.at, e.meters, (e.at at time zone public._city_tz((select city from c)))::date as day
    from public._clan_war_events(p_clan_id, p_week_start) e
  ),
  capped as (
    select ev.at,
      greatest(0, least(150, sum(ev.meters) over w) - least(150, sum(ev.meters) over w - ev.meters)) as eff
    from ev
    window w as (partition by ev.user_id, ev.day order by ev.at rows between unbounded preceding and current row)
  ),
  run as (
    select capped.at, sum(capped.eff) over (order by capped.at rows between unbounded preceding and current row) as cum
    from capped
  )
  select
    coalesce((select sum(eff) from capped), 0)::int,
    -- 17.12.2026: «Дальний заплыв» — финиша нет; 1000 м (последний буй) только для рисования реки.
    case when public._clan_far_mode(p_week_start) then 1000 else (select n from m) * 200 end,
    case when public._clan_far_mode(p_week_start) then null::timestamptz
         else (select min(run.at) from run where run.cum >= (select n from m) * 200) end,
    (select real_n from m);
$function$;

create or replace function public.clan_race_tick(p_city text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_ws timestamptz := public._city_week_start(p_city);
  v_far boolean := public._clan_far_mode(v_ws);
  r record;
  v_prev public.clan_weeks;
  v_ahead text;
  v_buoy int;
begin
  for r in
    select c.id, c.name, s.meters, s.finish, s.finished_at,
      row_number() over (order by s.finished_at nulls last, (s.meters::numeric / s.finish) desc, c.trophies desc, c.id) as rank
    from public.clans c
    cross join lateral public._clan_race_state(c.id, v_ws) s
    where c.city = p_city and c.disbanded_at is null and not public._clan_race_voided(c.id, v_ws)
      and public._clan_in_race(c.id, v_ws)
  loop
    select * into v_prev from public.clan_weeks w where w.clan_id = r.id and w.week_start = v_ws;
    insert into public.clan_weeks (clan_id, week_start, race_meters, race_finish, race_finished_at, race_rank)
    values (r.id, v_ws, r.meters, r.finish, r.finished_at, r.rank)
    on conflict (clan_id, week_start) do update set
      race_meters = excluded.race_meters, race_finish = excluded.race_finish,
      race_finished_at = excluded.race_finished_at, race_rank = excluded.race_rank;

    -- «Дальний заплыв»: клан без метров не «обгоняют» (у него ещё нет лодки на воде).
    if v_prev.race_rank is not null and r.rank > v_prev.race_rank and (not v_far or r.meters > 0)
       and (v_prev.overtaken_notified_at is null or v_prev.overtaken_notified_at < now() - interval '3 hours') then
      select c2.name into v_ahead from public.clans c2
      cross join lateral public._clan_race_state(c2.id, v_ws) s2
      where c2.city = p_city and c2.disbanded_at is null and c2.id <> r.id and not public._clan_race_voided(c2.id, v_ws)
        and public._clan_in_race(c2.id, v_ws)
      order by s2.finished_at nulls last, (s2.meters::numeric / s2.finish) desc limit 1;
      perform public._clan_notify(cm.user_id, 'clan_race_overtaken', null, r.id, jsonb_build_object('rank', r.rank, 'ahead', v_ahead))
      from public.clan_members cm where cm.clan_id = r.id and cm.left_at is null and public._clan_war_has(r.id, v_ws, cm.user_id);
      update public.clan_weeks set overtaken_notified_at = now() where clan_id = r.id and week_start = v_ws;
    end if;

    if v_far then
      -- Новый буй: всем в клане «прошли буй N м» (+ монеты этого буя в ночь итогов).
      v_buoy := public._clan_buoy_at(r.meters);
      if v_buoy > coalesce(v_prev.race_buoy, 0) then
        perform public._clan_notify(cm.user_id, 'clan_race_finished', null, r.id,
          jsonb_build_object('rank', r.rank, 'buoy', v_buoy, 'coins', public._clan_buoy_coins(v_buoy) - public._clan_buoy_coins(v_buoy - 1)))
        from public.clan_members cm where cm.clan_id = r.id and cm.left_at is null;
        update public.clan_weeks set race_buoy = v_buoy where clan_id = r.id and week_start = v_ws;
      end if;
    elsif r.finished_at is not null and not coalesce(v_prev.finished_notified, false) then
      perform public._clan_notify(cm.user_id, 'clan_race_finished', null, r.id, jsonb_build_object('rank', r.rank))
      from public.clan_members cm where cm.clan_id = r.id and cm.left_at is null and public._clan_war_has(r.id, v_ws, cm.user_id);
      update public.clan_weeks set finished_notified = true where clan_id = r.id and week_start = v_ws;
    end if;
  end loop;
end;
$function$;

create or replace function public.get_clan_race(p_city text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_ws timestamptz := public._city_week_start(p_city);
  v_mode boolean := public._clan_war_mode(v_ws);
  v_far boolean := public._clan_far_mode(v_ws);
  v_my_clan bigint;
  v_my_role text;
  v_today int := 0;
  v_tz text := public._city_tz(p_city);
  v_rowers jsonb := '[]'::jsonb;
  v_war public.clan_wars;
  v_roster jsonb := '[]'::jsonb;
  v_active int := 0;
begin
  select cm.clan_id, cm.role into v_my_clan, v_my_role
  from public.clan_members cm join public.clans c on c.id = cm.clan_id
  where cm.user_id = v_uid and cm.left_at is null and c.city = p_city;

  if v_my_clan is not null then
    select * into v_war from public.clan_wars w where w.clan_id = v_my_clan and w.week_start = v_ws;
    select count(*) into v_active from public.clan_members cm where cm.clan_id = v_my_clan and cm.left_at is null;

    select least(150, coalesce(sum(e.meters), 0)) into v_today
    from public._clan_war_events(v_my_clan, v_ws) e
    where e.user_id = v_uid and (e.at at time zone v_tz)::date = (now() at time zone v_tz)::date;

    select coalesce(jsonb_agg(jsonb_build_object('user_id', x.user_id, 'display_name', p.display_name, 'avatar_url', p.avatar_url, 'meters', x.m) order by x.m desc, p.display_name), '[]'::jsonb)
    into v_rowers
    from (
      select c.user_id, sum(c.eff)::int as m
      from (
        select e.user_id,
          greatest(0, least(150, sum(e.meters) over w) - least(150, sum(e.meters) over w - e.meters)) as eff
        from public._clan_war_events(v_my_clan, v_ws) e
        window w as (partition by e.user_id, (e.at at time zone v_tz)::date order by e.at rows between unbounded preceding and current row)
      ) c
      group by c.user_id
      having sum(c.eff) > 0
    ) x
    join public.profiles p on p.id = x.user_id;

    if v_war.id is not null then
      select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'display_name', p.display_name, 'avatar_url', p.avatar_url) order by p.display_name), '[]'::jsonb)
      into v_roster
      from public.clan_war_members m join public.profiles p on p.id = m.user_id where m.war_id = v_war.id;
    end if;
  end if;

  return jsonb_build_object(
    'week_start', v_ws,
    'week_end', v_ws + interval '7 days',
    'my_clan_id', v_my_clan,
    'my_today', v_today,
    'daily_cap', 150,
    'my_rowers', v_rowers,
    'war_mode', v_mode,
    -- 17.12.2026: «Дальний заплыв» — без состава и финиша, буи с монетами.
    'far_mode', v_far,
    'buoys', case when v_far then jsonb_build_array(
      jsonb_build_object('meters', 300, 'coins', 100),
      jsonb_build_object('meters', 600, 'coins', 100),
      jsonb_build_object('meters', 1000, 'coins', 150)) else '[]'::jsonb end,
    'my_role', v_my_role,
    'my_clan_active', v_active,
    'my_war', case when v_war.id is null then null else jsonb_build_object(
      'started_at', v_war.started_at, 'roster', v_roster, 'size', jsonb_array_length(v_roster),
      'me_in', exists (select 1 from public.clan_war_members m where m.war_id = v_war.id and m.user_id = v_uid)) end,
    'can_start', v_mode and v_my_clan is not null and v_war.id is null and v_active >= 3 and public._clan_role_rank(v_my_role) >= 3,
    'clans', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.rank)
      from (
        select c.id, c.name, c.crest, s.meters, s.finish, s.finished_at, s.members,
          row_number() over (order by s.finished_at nulls last, (s.meters::numeric / s.finish) desc, c.trophies desc, c.id) as rank
        from public.clans c
        cross join lateral public._clan_race_state(c.id, v_ws) s
        where c.city = p_city and c.disbanded_at is null and not public._clan_race_voided(c.id, v_ws)
          and public._clan_in_race(c.id, v_ws)
      ) r), '[]'::jsonb),
    'last_week', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'crest', c.crest, 'place', w.race_place,
        'finished', w.race_finished_at is not null, 'meters', w.race_meters, 'finish', w.race_finish,
        'far', public._clan_far_mode(w.week_start)) order by w.race_place)
      from public.clan_weeks w join public.clans c on c.id = w.clan_id
      where c.city = p_city and w.week_start = v_ws - interval '7 days' and w.race_place is not null and w.race_place <= 3), '[]'::jsonb)
  );
end;
$function$;

create or replace function public._settle_clan_week_at(p_city text, p_ws timestamp with time zone)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_ws timestamptz := p_ws;
  v_tz text := public._city_tz(p_city);
  v_far boolean := public._clan_far_mode(p_ws);
  v_clans int;
  r record;
  m record;
  v_points int;
  v_members int;
  v_tier int;
  v_chest_coins int;
  v_race_coins int;
  v_trophies int;
  v_xp int;
  v_mult int;
  v_won boolean;
  -- Клан (09): сколько монет клан получил за неделю, для доли в общак.
  v_chest_pool int;
  v_race_pool int;
  v_share int;
  -- 24.11.2026 (Э1): поймал ли участник рыбу за неделю; его монеты битвы.
  v_caught boolean;
  v_member_race int;
begin
  -- 17.12.2026: в «Дальнем заплыве» в итогах все кланы города (и с 0 м), но «в городе плывут два клана и больше»
  -- считается только по кланам, у которых есть метры, и награды за место получает только клан с метрами.
  select count(*) into v_clans from public.clans c
  where c.city = p_city and c.disbanded_at is null and c.created_at < v_ws + interval '7 days'
    and not public._clan_race_voided(c.id, v_ws) and public._clan_in_race(c.id, v_ws)
    and (not v_far or (select s.meters from public._clan_race_state(c.id, v_ws) s) > 0);

  for r in
    select x.*,
      case when x.voided or not x.in_race then null
           else row_number() over (partition by (x.voided or not x.in_race) order by x.finished_at nulls last, (x.meters::numeric / x.finish) desc, x.trophies desc, x.id)
      end as place
    from (
      select c.id, c.name, c.trophies, s.meters, s.finish, s.finished_at, public._clan_race_voided(c.id, v_ws) as voided,
        public._clan_in_race(c.id, v_ws) as in_race
      from public.clans c
      cross join lateral public._clan_race_state(c.id, v_ws) s
      where c.city = p_city and c.disbanded_at is null and c.created_at < v_ws + interval '7 days'
    ) x
  loop
    if exists (select 1 from public.clan_weeks w where w.clan_id = r.id and w.week_start = v_ws and w.settled_at is not null) then
      continue;
    end if;

    select count(*) into v_members from public.clan_members cm where cm.clan_id = r.id and cm.left_at is null;
    v_chest_pool := 0;
    v_race_pool := 0;
    select coalesce(sum(e.points), 0) into v_points from public._clan_week_events(r.id, v_ws) e;
    v_tier := public._chest_tier(v_points, v_members);
    v_chest_coins := case v_tier when 1 then 20 when 2 then 45 when 3 then 80 when 4 then 120 when 5 then 170 else 0 end;
    v_won := not r.voided and r.in_race and v_clans >= 2 and r.place = 1 and (not v_far or r.meters > 0);
    if r.voided or not r.in_race then
      v_race_coins := 0;
      v_trophies := 0;
      v_xp := v_tier * 15;
    elsif v_far then
      -- Буи 300 / 600 / 1000 м: 100 / +100 / +150; 600 м — прежние «доплыли» (10 трофеев, 40 опыта).
      -- Клан с 0 м получает место в итогах, но без наград за место.
      v_race_coins := public._clan_buoy_coins(r.meters)
        + (case when v_clans >= 2 and r.meters > 0 then case r.place when 1 then 120 when 2 then 60 when 3 then 30 else 0 end else 0 end);
      v_trophies := (case when r.meters >= 600 then 10 else 0 end)
        + (case when v_clans >= 2 and r.meters > 0 then case r.place when 1 then 30 when 2 then 15 when 3 then 5 else 0 end else 0 end);
      v_xp := v_tier * 15 + (case when r.meters >= 600 then 40 else 0 end)
        + (case when v_clans >= 2 and r.meters > 0 then case r.place when 1 then 30 when 2 then 20 when 3 then 10 else 0 end else 0 end);
    else
      v_race_coins := (case when r.finished_at is not null then 80 else 0 end)
        + (case when v_clans >= 2 then case r.place when 1 then 120 when 2 then 60 when 3 then 30 else 0 end else 0 end);
      v_trophies := (case when r.finished_at is not null then 10 else 0 end)
        + (case when v_clans >= 2 then case r.place when 1 then 30 when 2 then 15 when 3 then 5 else 0 end else 0 end);
      v_xp := v_tier * 15 + (case when r.finished_at is not null then 40 else 0 end)
        + (case when v_clans >= 2 then case r.place when 1 then 30 when 2 then 20 when 3 then 10 else 0 end else 0 end);
    end if;

    for m in
      select cm.user_id,
        coalesce((select sum(e.points) from public._clan_week_events(r.id, v_ws) e where e.user_id = cm.user_id), 0) as pts,
        coalesce((select sum(e.meters) from public._clan_war_events(r.id, v_ws) e where e.user_id = cm.user_id), 0) as mtr
      from public.clan_members cm where cm.clan_id = r.id and cm.left_at is null
    loop
      v_mult := public.coin_multiplier(m.user_id);
      v_caught := exists (select 1 from public.catches c where c.user_id = m.user_id and c.caught_at >= v_ws and c.caught_at < v_ws + interval '7 days');
      v_member_race := case when v_caught then v_race_coins else 0 end;
      if v_chest_coins > 0 and m.pts > 0 and v_caught then
        update public.profiles set coins = coins + v_chest_coins * v_mult where id = m.user_id;
        insert into public.coin_transactions (user_id, amount, reason, label)
        values (m.user_id, v_chest_coins * v_mult, 'clan_chest', 'Сундук клана «' || r.name || '»');
        -- 30.11.2026: + опыт клана за сундук.
        perform public._clan_notify(m.user_id, 'clan_chest_reward', null, r.id, jsonb_build_object('tier', v_tier, 'coins', v_chest_coins * v_mult, 'xp', v_tier * 15));
        v_chest_pool := v_chest_pool + v_chest_coins;
      end if;
      -- 17.12.2026: в «Дальнем заплыве» награда всем в клане, кто поймал рыбу, без порога «принёс 10 м».
      if (v_far or m.mtr >= 10) and not r.voided and r.in_race then
        if v_member_race > 0 then
          update public.profiles set coins = coins + v_member_race * v_mult where id = m.user_id;
          insert into public.coin_transactions (user_id, amount, reason, label)
          values (m.user_id, v_member_race * v_mult, 'clan_race',
            case when v_far then 'Битва кланов: ' || r.meters || ' м, ' || r.place || '-е место'
                 else 'Битва кланов: ' || r.place || '-е место' end);
          v_race_pool := v_race_pool + v_member_race;
        end if;
        -- 30.11.2026: + опыт клана за битву (без части сундука).
        perform public._clan_notify(m.user_id, 'clan_race_result', null, r.id,
          jsonb_build_object('place', r.place, 'finished', r.finished_at is not null, 'coins', v_member_race * v_mult, 'trophies', v_trophies, 'no_catch', not v_caught, 'xp', v_xp - v_tier * 15)
          || case when v_far then jsonb_build_object('meters', r.meters, 'buoy', public._clan_buoy_at(r.meters)) else '{}'::jsonb end);
        if v_won and (not v_far or v_caught) then
          insert into public.user_awards (user_id, kind, title, subtitle, description, period_key)
          values (m.user_id, 'clan_race_winner', 'Победитель битвы кланов', 'Клан «' || r.name || '»',
            'Клан «' || r.name || '» победил в битве кланов недели '
              || to_char(v_ws at time zone v_tz, 'DD.MM') || '–' || to_char((v_ws + interval '6 days') at time zone v_tz, 'DD.MM') || '.',
            to_char(v_ws at time zone v_tz, 'YYYY-MM-DD'))
          on conflict (user_id, kind, period_key) where period_key is not null do nothing;
        end if;
      end if;
    end loop;

    if public._clan_econ_on(r.id) then
      select e.chest_share into v_share from public.clan_economy e where e.id = 1;
      if floor(v_chest_pool * v_share / 100.0) >= 1 then
        perform public._clan_treasury_add(r.id, floor(v_chest_pool * v_share / 100.0)::int, 'chest_share', null, 'Сундук недели');
      end if;
      if floor(v_race_pool * v_share / 100.0) >= 1 then
        perform public._clan_treasury_add(r.id, floor(v_race_pool * v_share / 100.0)::int, 'race_share', null, 'Битва кланов недели');
      end if;
    end if;
    update public.clans set xp = xp + v_xp, trophies = greatest(0, trophies + v_trophies) where id = r.id;
    insert into public.clan_weeks (clan_id, week_start, chest_points, chest_tier, race_meters, race_finish, race_finished_at, race_place, race_coins, race_trophies, race_won, settled_at)
    values (r.id, v_ws, v_points, v_tier, r.meters, r.finish, r.finished_at, r.place, v_race_coins, v_trophies, v_won, now())
    on conflict (clan_id, week_start) do update set
      chest_points = excluded.chest_points, chest_tier = excluded.chest_tier, race_meters = excluded.race_meters,
      race_finish = excluded.race_finish, race_finished_at = excluded.race_finished_at, race_place = excluded.race_place,
      race_coins = excluded.race_coins, race_trophies = excluded.race_trophies, race_won = excluded.race_won, settled_at = now();
    insert into public.clan_events (clan_id, kind, payload)
    values (r.id, 'week_result', jsonb_build_object('place', r.place, 'tier', v_tier, 'trophies', v_trophies, 'xp', v_xp,
      'finished', r.finished_at is not null, 'voided', r.voided, 'won', v_won, 'in_race', r.in_race)
      || case when v_far then jsonb_build_object('meters', r.meters, 'buoy', public._clan_buoy_at(r.meters)) else '{}'::jsonb end);
  end loop;
end;
$function$;

-- _clan_far_mode — как _clan_war_mode (чистая проверка даты, её зовёт _clan_war_mode с правами вызывающего): права по умолчанию.
-- Буи — только сервер (как остальные _clan_*).
revoke all on function public._clan_buoy_coins(int) from public, anon, authenticated;
revoke all on function public._clan_buoy_at(int) from public, anon, authenticated;

-- Прогон 01_far_swim.sql (всё откатывается: в конце raise exception с итогом).
-- Запуск: begin; <01_far_swim.sql>; <этот файл>
-- 1. Для пробы «Дальний заплыв» включается с 01.11.2026, чтобы пересчитать прошлые недели 16.11–07.12 по новым правилам.
-- 2. Каждая неделя Батуми и Москвы пересчитывается заново (settled_at = null) — сколько монет битвы вышло бы, кому, за что.
-- 3. Текущая неделя: get_clan_race от лица участника BFC и clan_race_tick('batumi') — что увидит и какие уведомления придут.
create or replace function public._clan_far_mode(p_week_start timestamptz)
returns boolean language sql immutable as $$ select p_week_start >= timestamptz '2026-11-01 00:00:00+00' $$;

create temp table _dry (k text, v jsonb) on commit drop;

do $t$
declare
  w date;
  c text;
  v_ws timestamptz;
  v_tx bigint;
  v_n bigint;
begin
  foreach c in array array['batumi', 'moscow'] loop
    foreach w in array array['2026-11-18', '2026-11-25', '2026-12-02', '2026-12-09']::date[] loop
      v_ws := date_trunc('week', (w::timestamp)) at time zone public._city_tz(c);
      select coalesce(max(id), 0) into v_tx from public.coin_transactions;
      select coalesce(max(id), 0) into v_n from public.notifications;
      update public.clan_weeks cw set settled_at = null from public.clans cl
        where cl.id = cw.clan_id and cl.city = c and cw.week_start = v_ws;
      perform public._settle_clan_week_at(c, v_ws);
      insert into _dry select 'settle ' || c || ' ' || w, jsonb_build_object(
        'clans', (select jsonb_agg(jsonb_build_object('clan', cl.name, 'm', cw.race_meters, 'place', cw.race_place,
                    'coins_each', cw.race_coins, 'trophies', cw.race_trophies,
                    'paid_to', (select count(*) from public.coin_transactions t join public.clan_members cm on cm.user_id = t.user_id and cm.clan_id = cl.id and cm.left_at is null
                                where t.id > v_tx and t.reason = 'clan_race'))
                    order by cw.race_place nulls last)
                  from public.clan_weeks cw join public.clans cl on cl.id = cw.clan_id where cl.city = c and cw.week_start = v_ws),
        'race_coins_new', (select coalesce(sum(amount), 0) from public.coin_transactions where id > v_tx and reason = 'clan_race'),
        'race_coins_old', (select coalesce(sum(t.amount), 0) from public.coin_transactions t
                            where t.id <= v_tx and t.reason = 'clan_race' and t.created_at >= v_ws + interval '7 days' and t.created_at < v_ws + interval '8 days'
                              and exists (select 1 from public.clan_members cm join public.clans cl on cl.id = cm.clan_id where cm.user_id = t.user_id and cl.city = c)),
        'labels', (select jsonb_agg(distinct label) from public.coin_transactions where id > v_tx and reason = 'clan_race'),
        'notif', (select jsonb_object_agg(kind, n) from (select kind, count(*) n from public.notifications where id > v_n group by kind) z));
    end loop;
  end loop;

  -- Текущая неделя глазами участника BFC.
  perform set_config('request.jwt.claims', json_build_object('sub', (
    select cm.user_id from public.clan_members cm join public.clans cl on cl.id = cm.clan_id
    where cl.name = 'BFC' and cm.left_at is null and cm.role = 'leader' limit 1), 'role', 'authenticated')::text, true);
  insert into _dry select 'get_clan_race batumi', (select jsonb_build_object('far_mode', r->'far_mode', 'war_mode', r->'war_mode', 'can_start', r->'can_start',
    'buoys', r->'buoys', 'clans', (select jsonb_agg(jsonb_build_object('n', x->'name', 'm', x->'meters', 'f', x->'finish', 'fin', x->'finished_at', 'rank', x->'rank')) from jsonb_array_elements(r->'clans') x),
    'rowers', jsonb_array_length(r->'my_rowers'), 'last_week', r->'last_week')
    from (select public.get_clan_race('batumi') r) q);

  select coalesce(max(id), 0) into v_n from public.notifications;
  perform public.clan_race_tick('batumi');
  insert into _dry select 'tick batumi', jsonb_build_object(
    'notif', (select jsonb_agg(jsonb_build_object('kind', kind, 'buoy', payload->'buoy', 'coins', payload->'coins', 'rank', payload->'rank')) from public.notifications where id > v_n),
    'weeks', (select jsonb_agg(jsonb_build_object('clan', cl.name, 'buoy', cw.race_buoy, 'rank', cw.race_rank, 'm', cw.race_meters))
              from public.clan_weeks cw join public.clans cl on cl.id = cw.clan_id where cl.city = 'batumi' and cw.week_start = public._city_week_start('batumi')));

  raise exception 'DRYRUN %', (select jsonb_pretty(jsonb_object_agg(k, v)) from _dry);
end $t$;

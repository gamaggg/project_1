-- Прогон 04 (календарь 5–31.12) в откатываемой транзакции: миграция → проверки суперадмином → откат → сверка.
do $dry$
declare
  out text := ''; v_super uuid; r jsonb; v_sql text; v_before jsonb; v_after jsonb; v_c0 int; v_c1 int;
begin
  select jsonb_object_agg(p.proname, md5(p.prosrc)) into v_before from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname in ('_ny_advent_reward','_ny_advent_today','get_ny_advent','claim_ny_advent');
  select id into v_super from public.profiles where is_super_admin limit 1;
  v_sql := $m04$-- Календарь до Нового года (05.12.2026, решение владельца): вместо «12 новогодних дней» — адвент-календарь с 5 по 31
-- декабря, 27 дверец, по одной на дату (по времени города игрока). Дверцы дат до выпуска не показываются.
-- Награды: монеты 30→80 (всего 1 055), ключи 13, 20 и 27.12, щиты 10 и 21.12 (при полном запасе — 100 монет),
-- ×2 монеты на 24 ч 24.12, скин «Ёлочная игрушка» 31.12. То же — ADVENT_REWARDS в web/lib/newYear.ts.
-- Применять после 01 (уже применена). Откат: 04_advent_december_ROLLBACK.sql.

alter table public.ny_advent_claims drop constraint if exists ny_advent_claims_day_check;
alter table public.ny_advent_claims add constraint ny_advent_claims_day_check check (day between 1 and 27);

-- День 1 = 5 декабря.
create or replace function public._ny_advent_reward(p_day int)
 returns jsonb
 language sql
 immutable
as $function$
  select case p_day
    when 1 then '{"kind":"coins","amount":30}'
    when 2 then '{"kind":"coins","amount":30}'
    when 3 then '{"kind":"coins","amount":35}'
    when 4 then '{"kind":"coins","amount":35}'
    when 5 then '{"kind":"coins","amount":40}'
    when 6 then '{"kind":"shield"}'
    when 7 then '{"kind":"coins","amount":40}'
    when 8 then '{"kind":"coins","amount":45}'
    when 9 then '{"kind":"key"}'
    when 10 then '{"kind":"coins","amount":45}'
    when 11 then '{"kind":"coins","amount":50}'
    when 12 then '{"kind":"coins","amount":50}'
    when 13 then '{"kind":"coins","amount":55}'
    when 14 then '{"kind":"coins","amount":55}'
    when 15 then '{"kind":"coins","amount":60}'
    when 16 then '{"kind":"key"}'
    when 17 then '{"kind":"shield"}'
    when 18 then '{"kind":"coins","amount":60}'
    when 19 then '{"kind":"coins","amount":65}'
    when 20 then '{"kind":"double_coins"}'
    when 21 then '{"kind":"coins","amount":65}'
    when 22 then '{"kind":"coins","amount":70}'
    when 23 then '{"kind":"key"}'
    when 24 then '{"kind":"coins","amount":70}'
    when 25 then '{"kind":"coins","amount":75}'
    when 26 then '{"kind":"coins","amount":80}'
    when 27 then '{"kind":"skin","item_id":"skin_ny_ornament"}'
  end::jsonb
$function$;

-- Сегодня — номер дня от 5 декабря по времени города игрока (28 и больше — календарь кончился).
create or replace function public._ny_advent_today(p_user uuid, out start_date date, out today int)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select date '2026-12-05', ((now() at time zone public._city_tz(public._profile_city(p_user)))::date - date '2026-12-05') + 1
$function$;
revoke all on function public._ny_advent_today(uuid) from public, anon, authenticated;

-- Первая показанная дверца: день выпуска (дверцы дат до выпуска не показываются).
create or replace function public._ny_advent_first(p_user uuid)
 returns int
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select least(27, greatest(1, ((coalesce((select f.released_at from public.feature_release f where f.key = 'new_year'), now())
           at time zone public._city_tz(public._profile_city(p_user)))::date - date '2026-12-05') + 1))
$function$;
revoke all on function public._ny_advent_first(uuid) from public, anon, authenticated;

create or replace function public.get_ny_advent()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_start date;
  v_today int;
  v_first int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if not public._ny_on(v_uid) then
    return '{}'::jsonb;
  end if;
  select a.start_date, a.today into v_start, v_today from public._ny_advent_today(v_uid) a;
  v_first := public._ny_advent_first(v_uid);
  return jsonb_build_object(
    'start_date', v_start,
    'first', v_first,
    'today', case when v_today < 1 then null else least(v_today, 28) end,
    'days', (select jsonb_agg(jsonb_build_object('day', d, 'date', v_start + (d - 1), 'claimed', c.day is not null, 'got', c.kind, 'amount', c.amount) order by d)
               from generate_series(v_first, 27) d
               left join public.ny_advent_claims c on c.user_id = v_uid and c.day = d));
end;
$function$;
revoke all on function public.get_ny_advent() from public, anon;
grant execute on function public.get_ny_advent() to authenticated;
$m04$;
  out := 'md5(04)=' || md5(v_sql);
  execute v_sql;
  perform set_config('request.jwt.claims', json_build_object('sub', v_super, 'role', 'authenticated')::text, true);
  r := public.get_ny_advent();
  out := out || E'\n[get] first=' || (r->>'first') || ' today=' || (r->>'today') || ' doors=' || jsonb_array_length(r->'days')
     || ' firstdate=' || (r->'days'->0->>'date') || ' lastdate=' || (r->'days'->-1->>'date');
  select coins into v_c0 from public.profiles where id = v_super;
  r := public.claim_ny_advent((public.get_ny_advent()->>'today')::int);
  select coins into v_c1 from public.profiles where id = v_super;
  out := out || E'\n[claim today] ' || r::text || ' coins+' || (v_c1 - v_c0);
  begin perform public.claim_ny_advent(2); out := out || ' d2=ALLOWED(bad)'; exception when others then out := out || ' d2=' || sqlerrm; end;
  begin perform public.claim_ny_advent(28); out := out || ' d28=ALLOWED(bad)'; exception when others then out := out || ' d28=' || sqlerrm; end;
  -- Выпуск 08.12 → дверцы с 4-й.
  update public.feature_release set released_at = timestamptz '2026-12-08 12:00:00+03' where key = 'new_year';
  r := public.get_ny_advent();
  out := out || E'\n[release 08.12] first=' || (r->>'first') || ' doors=' || jsonb_array_length(r->'days');
  update public.feature_release set released_at = now() where key = 'new_year';
  out := out || E'\n[rewards] total coins=' || (select sum((public._ny_advent_reward(d)->>'amount')::int) from generate_series(1,27) d)
     || ' specials=' || (select string_agg(d || ':' || (public._ny_advent_reward(d)->>'kind'), ' ') from generate_series(1,27) d where public._ny_advent_reward(d)->>'kind' <> 'coins');
  delete from public.ny_advent_claims where user_id = v_super;
  v_sql := $rb$-- Откат 04: снова «12 новогодних дней» (как в 01_new_year.sql). Дверцы с номером больше 12 удаляются.
delete from public.ny_advent_claims where day > 12;
alter table public.ny_advent_claims drop constraint if exists ny_advent_claims_day_check;
alter table public.ny_advent_claims add constraint ny_advent_claims_day_check check (day between 1 and 12);
drop function if exists public._ny_advent_first(uuid);

create or replace function public._ny_advent_reward(p_day int)
 returns jsonb
 language sql
 immutable
as $function$
  select case p_day
    when 1 then '{"kind":"coins","amount":50}'
    when 2 then '{"kind":"coins","amount":60}'
    when 3 then '{"kind":"coins","amount":70}'
    when 4 then '{"kind":"key"}'
    when 5 then '{"kind":"coins","amount":80}'
    when 6 then '{"kind":"shield"}'
    when 7 then '{"kind":"coins","amount":100}'
    when 8 then '{"kind":"key"}'
    when 9 then '{"kind":"coins","amount":120}'
    when 10 then '{"kind":"double_coins"}'
    when 11 then '{"kind":"coins","amount":150}'
    when 12 then '{"kind":"skin","item_id":"skin_ny_ornament"}'
  end::jsonb
$function$;

create or replace function public._ny_advent_today(p_user uuid, out start_date date, out today int)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select s.d, ((now() at time zone public._city_tz(public._profile_city(p_user)))::date - s.d) + 1
  from (select (coalesce((select f.released_at from public.feature_release f where f.key = 'new_year'), now())
                at time zone public._city_tz(public._profile_city(p_user)))::date as d) s
$function$;
revoke all on function public._ny_advent_today(uuid) from public, anon, authenticated;

create or replace function public.get_ny_advent()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_start date;
  v_today int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if not public._ny_on(v_uid) then
    return '{}'::jsonb;
  end if;
  select a.start_date, a.today into v_start, v_today from public._ny_advent_today(v_uid) a;
  return jsonb_build_object(
    'start_date', v_start,
    'today', case when v_today < 1 then null else least(v_today, 13) end,
    'days', (select jsonb_agg(jsonb_build_object('day', d, 'date', v_start + (d - 1), 'claimed', c.day is not null, 'got', c.kind) order by d)
               from generate_series(1, 12) d
               left join public.ny_advent_claims c on c.user_id = v_uid and c.day = d));
end;
$function$;
revoke all on function public.get_ny_advent() from public, anon;
grant execute on function public.get_ny_advent() to authenticated;
$rb$;
  out := out || ' md5(rb)=' || md5(v_sql);
  execute v_sql;
  select jsonb_object_agg(p.proname, md5(p.prosrc)) into v_after from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname in ('_ny_advent_reward','_ny_advent_today','get_ny_advent','claim_ny_advent');
  out := out || E'\n[rollback] identical=' || (v_before = v_after) || ' first fn gone=' || (to_regprocedure('public._ny_advent_first(uuid)') is null);
  raise exception 'DRYRUN: %', out;
end $dry$;

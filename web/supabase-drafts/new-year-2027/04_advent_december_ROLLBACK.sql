-- Откат 04: снова «12 новогодних дней» (как в 01_new_year.sql). Дверцы с номером больше 12 удаляются.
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

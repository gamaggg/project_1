-- Dry run of 02: the migration, one tick, and the schedule it gives; ends with an exception, nothing stays.
-- Cities prep (11.12.2026), part 2 of 2: one scheduler for every city instead of 9 cron jobs per city.
-- Before: 144 jobs (16 cities × pick/announce hot, challenge deadline, two clan-war reminders, clan week settle,
-- weekly awards, catch of the month, forecast alert), each at a fixed UTC time picked by hand for its city
-- (and drifting by an hour for Kyiv/Odesa/Varna when summer time changes).
-- After: city-cron-tick (every 5 min) runs each task when its local time has come in each city of
-- city_config, once per slot (city_cron_runs), catching up for 6 h if a tick was missed; forecast-alert
-- (every 5 min) calls the same route once per due city. A new city needs only its city_config row.
-- Local times are the ones the old jobs had: Fri 12:00 pick hot, 12:05 announce; Sat 00:15 challenge deadline;
-- Sun 12:00 last clan-war reminder; Mon 00:05 weekly awards, 00:10 clan week settle, 10:00 clan-war start;
-- day 1 03:10 catch of the month; every day 19:00 forecast.
-- The forecast job's command is copied from the old forecast-alert-batumi job (its Authorization header
-- included), so no key is written here. Rollback: 02_city_cron_loop_ROLLBACK.sql.

create table public.city_cron_runs (
  city text not null references public.city_config(id) on delete cascade,
  task text not null,
  slot timestamp not null,          -- the slot's local time in that city
  ran_at timestamptz not null default now(),
  error text,
  primary key (city, task, slot)
);
alter table public.city_cron_runs enable row level security;
revoke all on public.city_cron_runs from public, anon, authenticated;
grant all on public.city_cron_runs to service_role;

-- When a task's current slot is, in a city's local time.
create or replace function public._city_cron_slot(p_task text, p_local timestamp)
 returns timestamp
 language sql
 immutable
as $function$
  select case p_task
    when 'pick_hot'           then date_trunc('week', p_local) + interval '4 days 12:00'
    when 'announce_hot'       then date_trunc('week', p_local) + interval '4 days 12:05'
    when 'challenge_deadline' then date_trunc('week', p_local) + interval '5 days 00:15'
    when 'war_last'           then date_trunc('week', p_local) + interval '6 days 12:00'
    when 'weekly_awards'      then date_trunc('week', p_local) + interval '00:05'
    when 'week_settle'        then date_trunc('week', p_local) + interval '00:10'
    when 'war_start'          then date_trunc('week', p_local) + interval '10:00'
    when 'catch_of_month'     then date_trunc('month', p_local) + interval '03:10'
    when 'forecast_alert'     then date_trunc('day', p_local) + interval '19:00'
  end
$function$;

-- The cities where p_task is due now and has not run for this slot; marks them as run.
create or replace function public._city_cron_claim(p_task text)
 returns setof text
 language plpgsql
 set search_path to 'public'
as $function$
declare
  r record;
  v_local timestamp;
  v_slot timestamp;
begin
  for r in select c.id, c.tz from public.city_config c order by c.id loop
    v_local := now() at time zone r.tz;
    v_slot := public._city_cron_slot(p_task, v_local);
    if v_slot is not null and v_local >= v_slot and v_local < v_slot + interval '6 hours' then
      insert into public.city_cron_runs (city, task, slot) values (r.id, p_task, v_slot) on conflict do nothing;
      if found then
        return next r.id;
      end if;
    end if;
  end loop;
end
$function$;

create or replace function public.city_cron_tick()
 returns void
 language plpgsql
 set search_path to 'public'
as $function$
declare
  v_task text;
  v_city text;
  v_err text;
begin
  -- In the order a missed tick should catch up in: awards before the clan week closes, pick before announce.
  foreach v_task in array array['weekly_awards', 'week_settle', 'war_start', 'pick_hot', 'announce_hot',
                                'challenge_deadline', 'war_last', 'catch_of_month'] loop
    for v_city in select * from public._city_cron_claim(v_task) loop
      begin
        case v_task
          when 'pick_hot' then perform public.pick_hot_sectors(v_city);
          when 'announce_hot' then perform public.announce_hot_sectors(v_city);
          when 'challenge_deadline' then perform public.notify_challenge_deadline_approaching(v_city, public._city_tz(v_city));
          when 'war_last' then perform public.clan_war_reminder(v_city, 'last');
          when 'war_start' then perform public.clan_war_reminder(v_city, 'start');
          when 'weekly_awards' then perform public.grant_all_weekly_awards(public._city_prefix(v_city), public._city_tz(v_city));
          when 'week_settle' then perform public.settle_clan_week(v_city);
          when 'catch_of_month' then perform public.grant_catch_of_month_awards(public._city_prefix(v_city), public._city_tz(v_city));
        end case;
      exception when others then
        -- One city's failure leaves the others; the error is kept and goes to the Telegram alerts.
        get stacked diagnostics v_err = message_text;
        update public.city_cron_runs set error = v_err
          where city = v_city and task = v_task and ran_at = now();
        perform public._system_alert('cron:city:' || v_task,
          format(E'Ломается: %s в городе %s\nЧто случилось: %s', v_task, v_city, left(v_err, 300)));
      end;
    end loop;
  end loop;
  delete from public.city_cron_runs where ran_at < now() - interval '60 days';
end
$function$;

revoke execute on function public._city_cron_slot(text, timestamp) from public, anon, authenticated;
revoke execute on function public._city_cron_claim(text) from public, anon, authenticated;
revoke execute on function public.city_cron_tick() from public, anon, authenticated;

-- Slots whose time has already passed this week/month/day were done by the old jobs: mark them,
-- so the switch never repeats a message or an award.
insert into public.city_cron_runs (city, task, slot)
select c.id, t.task, public._city_cron_slot(t.task, now() at time zone c.tz)
from public.city_config c
cross join unnest(array['pick_hot', 'announce_hot', 'challenge_deadline', 'war_last', 'weekly_awards',
                        'week_settle', 'war_start', 'catch_of_month', 'forecast_alert']) as t(task)
where now() at time zone c.tz >= public._city_cron_slot(t.task, now() at time zone c.tz);

-- The forecast job: the old Batumi command with the city taken from the claim.
do $$
declare
  v_old text;
  v_new text;
begin
  select btrim(command, E' \n\t;') into v_old from cron.job where jobname = 'forecast-alert-batumi';
  if v_old is null or position('''https://catchrange.com/api/telegram/forecast-alert?city=batumi''' in v_old) = 0 then
    raise exception 'forecast-alert-batumi command not as expected';
  end if;
  v_new := replace(v_old, '''https://catchrange.com/api/telegram/forecast-alert?city=batumi''',
                          '''https://catchrange.com/api/telegram/forecast-alert?city='' || c.city')
           || E'\n  from public._city_cron_claim(''forecast_alert'') as c(city);';
  perform cron.schedule('forecast-alert', '*/5 * * * *', v_new);
end
$$;

select cron.schedule('city-cron-tick', '1-59/5 * * * *', 'select public.city_cron_tick();');

-- The old per-city jobs: kept in a table for the rollback (like cron.job itself, no one but the owner reads it),
-- then removed.
create table public._cron_backup_2026_12_11 as
select j.jobname, j.schedule, j.command
from cron.job j
where j.jobname ~ '^(announce-hot|pick-hot|challenge-deadline|clan-war-reminder-last|clan-war-reminder-start|clan-week-settle|grant-catch-of-month|grant-weekly-rank-awards|forecast-alert)-';
alter table public._cron_backup_2026_12_11 enable row level security;
revoke all on public._cron_backup_2026_12_11 from public, anon, authenticated;

select cron.unschedule(j.jobid)
from cron.job j
where j.jobname ~ '^(announce-hot|pick-hot|challenge-deadline|clan-war-reminder-last|clan-war-reminder-start|clan-week-settle|grant-catch-of-month|grant-weekly-rank-awards|forecast-alert)-';

select public.city_cron_tick();

do $chk$
declare v_old int; v_new text; v_backup int; v_seeded int; v_slots text; v_fc text;
begin
  select count(*) into v_old from cron.job where jobname ~ '^(announce-hot|pick-hot|challenge-deadline|clan-war-reminder-last|clan-war-reminder-start|clan-week-settle|grant-catch-of-month|grant-weekly-rank-awards|forecast-alert)-';
  select string_agg(jobname || ' ' || schedule, '; ') into v_new from cron.job where jobname in ('city-cron-tick', 'forecast-alert');
  select count(*) into v_backup from public._cron_backup_2026_12_11;
  select count(*) into v_seeded from public.city_cron_runs;
  select regexp_replace(command, 'Bearer [0-9A-Za-z]+', 'Bearer ***') into v_fc from cron.job where jobname = 'forecast-alert';
  -- the slots of the week starting next Monday, in UTC, for three cities
  select string_agg(format('%s/%s=%s', c.id, t.task,
           to_char((public._city_cron_slot(t.task, timestamp '2026-12-14 00:00' + interval '1 day' * case when t.task = 'catch_of_month' then 18 else 0 end) + case when t.task='forecast_alert' then interval '0' else interval '0' end) at time zone c.tz at time zone 'UTC', 'Dy HH24:MI')), ', ' order by c.id, t.task)
    into v_slots
  from public.city_config c cross join unnest(array['pick_hot','announce_hot','challenge_deadline','war_last','weekly_awards','week_settle','war_start','catch_of_month','forecast_alert']) t(task)
  where c.id in ('batumi', 'moscow', 'kyiv');
  raise exception E'DRYRUN 02: old jobs left %, new: %, backup %, seeded %\nforecast: %\nslots UTC: %', v_old, v_new, v_backup, v_seeded, v_fc, v_slots;
end
$chk$;

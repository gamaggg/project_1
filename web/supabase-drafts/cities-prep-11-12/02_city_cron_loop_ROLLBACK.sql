-- Rollback of 02_city_cron_loop.sql: the 144 per-city jobs back from the backup table, the loop removed.
select cron.schedule(b.jobname, b.schedule, b.command) from public._cron_backup_2026_12_11 b;
select cron.unschedule(j.jobid) from cron.job j where j.jobname in ('city-cron-tick', 'forecast-alert');
drop function public.city_cron_tick();
drop function public._city_cron_claim(text);
drop function public._city_cron_slot(text, timestamp);
drop table public.city_cron_runs;
drop table public._cron_backup_2026_12_11;

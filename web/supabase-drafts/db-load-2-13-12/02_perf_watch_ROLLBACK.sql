-- ОТКАТ db-load-2-13-12/02
select cron.unschedule('perf-watch');
drop function if exists public._perf_watch();
drop table if exists public._perf_snapshot;

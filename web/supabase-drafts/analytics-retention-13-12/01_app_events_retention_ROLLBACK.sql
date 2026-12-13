-- Откат: расписание, «за всё время» в статистике, функции и список. Удалённые ночной задачей записи аналитики
-- не восстанавливаются (копия — в ночной копии базы на GitHub, 30 дней: docs/50 Эксплуатация/Резервные копии базы.md).
select cron.unschedule('analytics-retention');
do $mig$
declare v_def text := pg_get_functiondef('public.get_app_stats_range'::regproc);
  v_start int := position($s$,
        'ever_active'$s$ in v_def);
  v_end int := position($e$'ever_since', (select min(v.first_seen) from public.app_visitors v)$e$ in v_def);
begin
  if v_start = 0 or v_end = 0 then raise exception 'ever_* not found'; end if;
  v_end := v_end + length($e$'ever_since', (select min(v.first_seen) from public.app_visitors v)$e$);
  execute substr(v_def, 1, v_start - 1) || substr(v_def, v_end);
end
$mig$;
drop function if exists public._app_events_retention();
drop function if exists public._app_visitors_refresh(timestamptz);
drop table if exists public.app_visitors;

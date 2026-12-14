-- Rollback of 03: forecast-alert calls the site for every city again.
do $m$
declare v_new text := 'from public._city_cron_claim(''forecast_alert'') as c(city);';
  v_old text := 'from public._city_cron_claim(''forecast_alert'') as c(city) where public._city_has_forecast_audience(c.city);';
  v_id bigint; v_cmd text;
begin
  select jobid, command into v_id, v_cmd from cron.job where jobname = 'forecast-alert';
  if v_cmd not like '%' || v_old || '%' then raise exception 'forecast-alert command is not the edited one'; end if;
  perform cron.alter_job(v_id, command := replace(v_cmd, v_old, v_new));
end $m$;
drop function if exists public._city_has_forecast_audience(text);

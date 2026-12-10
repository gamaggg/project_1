-- Откат 04_cron_jobs.sql: снять задания новых городов.
do $$
declare j record;
begin
  for j in select jobname from cron.job where jobname ~ '-(krasnodar|baku|ganja|qusar)$' loop
    perform cron.unschedule(j.jobname);
  end loop;
end $$;

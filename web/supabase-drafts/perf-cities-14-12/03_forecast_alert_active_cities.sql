-- 14.12.2026 · Before the 5–6 city waves.
-- forecast-alert (every 5 min) calls catchrange.com/api/telegram/forecast-alert once a day per city at its local
-- slot: 71 calls a day now, 262 after the waves, ~95 of them (the CET cities) in the same minute, each with its
-- database queries and weather calls. Only 9 cities have players. The messages go to players of the city with a
-- catch in 60 days (queue_bite_forecast) and to holders of its sectors (queue_sector_forecast), so a city with
-- neither gets nothing anyway: it is now skipped. The day's slot is still claimed (_city_cron_claim), so nothing
-- retries. The job's command (with its key) is edited in place, the key is not written here.
create or replace function public._city_has_forecast_audience(p_city text)
returns boolean
language sql
stable
set search_path to 'public'
as $$
  select exists (select 1 from public.profiles p
                  where p.city = p_city and not coalesce(p.is_blocked, false)
                    and exists (select 1 from public.catches c where c.user_id = p.id and c.caught_at > now() - interval '60 days'))
      or exists (select 1 from public.city_config cc join public.territories t
                   on substring(t.id, '^[A-Z]+') = cc.prefix and t.owner_id is not null and not t.is_deleted
                  where cc.id = p_city)
      or exists (select 1 from public.city_config cc join public.territory_shares s
                   on substring(s.territory_id, '^[A-Z]+') = cc.prefix
                  where cc.id = p_city);
$$;
revoke all on function public._city_has_forecast_audience(text) from public, anon, authenticated;

do $m$
declare v_old text := 'from public._city_cron_claim(''forecast_alert'') as c(city);';
  v_new text := 'from public._city_cron_claim(''forecast_alert'') as c(city) where public._city_has_forecast_audience(c.city);';
  v_id bigint; v_cmd text;
begin
  select jobid, command into v_id, v_cmd from cron.job where jobname = 'forecast-alert';
  if v_id is null then raise exception 'forecast-alert job not found'; end if;
  if (length(v_cmd) - length(replace(v_cmd, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'forecast-alert command is not the expected one';
  end if;
  perform cron.alter_job(v_id, command := replace(v_cmd, v_old, v_new));
end $m$;

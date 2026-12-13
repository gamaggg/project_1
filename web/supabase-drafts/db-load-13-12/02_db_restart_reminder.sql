-- 13.12.2026: a daily reminder to the super admins (system_alert → «Активность» + Telegram) once the database
-- has run 85+ days without a restart. 13.12 the Nano instance, up 100 days, ran out of memory (swap) and every
-- request timed out; a «Fast database reboot» fixed it at once. Supabase has no scheduled restart, and an automatic
-- one would need a Management API token, so the owner restarts by hand (in quiet hours).
-- How: Supabase → Project Settings → General → Restart project ▾ → Fast database reboot.

create or replace function public._db_restart_reminder()
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_days int := extract(day from now() - pg_postmaster_start_time())::int;
begin
  if v_days < 85 then return; end if;
  -- key with the date: one reminder a day (_system_alert only holds a key back for an hour)
  perform public._system_alert('db_restart_due:' || to_char(now() at time zone 'Europe/Moscow', 'YYYY-MM-DD'),
    format(E'Пора перезапустить базу\nЧто случилось: база работает без перезапуска %s дней. На сервере Nano память со временем уходит в подкачку, и всё приложение начинает тормозить (так было 13.12.2026 на 100-й день).\n\nЧто сделать (лучше ночью, 23:00–06:00 по Москве): Supabase → Project Settings → General → Restart project ▾ → Fast database reboot. Простой около 2 минут.',
      v_days));
end;
$function$;

revoke all on function public._db_restart_reminder() from public, anon, authenticated;

select cron.schedule('db-restart-reminder', '0 7 * * *', $$select public._db_restart_reminder()$$);

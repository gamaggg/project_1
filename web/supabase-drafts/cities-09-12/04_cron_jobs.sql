-- Регулярные задания новых городов (09.12.2026): те же девять заданий, что у шаблонного города, с тем же
-- расписанием (cron в UTC), но на несколько минут позже, чтобы города не стартовали вместе.
--   Краснодар (krasnodar) — шаблон Москва, +9 мин (занято до +8: Одесса).
--   Баку (baku), Гянджа (ganja), Кусары (qusar) — шаблон Батуми: Asia/Baku, как Тбилиси, UTC+4 круглый год;
--                           +3, +4, +5 мин (Ереван +2).
-- В командах подставляются имя города (`'moscow'` / `city=moscow`), буква сектора и часовой пояс.
-- Секрет прогноза клёва берётся из команды шаблонного задания, в файле его нет.
-- Прогноз клёва зовёт сайт, только если в городе есть занятые сектора (как у второй волны).
-- Общие тики clan-race-tick и rating-tick с 22.11 идут по city_config: новые города подхватят сами.
-- Откат: 04_cron_jobs_ROLLBACK.sql
do $cron$
declare
  t record;
  j record;
  v_name text;
  v_min int;
  v_hour text;
  v_sched text;
  v_cmd text;
  v_id bigint;
begin
  for t in
    select * from (values
      ('krasnodar', 'R', 'moscow', 'M', 'Europe/Moscow', 9, 0),
      ('baku',      'U', 'batumi', 'B', 'Asia/Tbilisi',  3, 0),
      ('ganja',     'G', 'batumi', 'B', 'Asia/Tbilisi',  4, 0),
      ('qusar',     'Q', 'batumi', 'B', 'Asia/Tbilisi',  5, 0)
    ) as v(city, prefix, tmpl, tprefix, ttz, mins, hours)
  loop
    for j in
      select jobname, schedule, command from cron.job
      where jobname ~ ('-' || t.tmpl || '$')
    loop
      v_name := regexp_replace(j.jobname, '-' || t.tmpl || '$', '-' || t.city);
      v_min := (split_part(j.schedule, ' ', 1))::int + t.mins;
      if v_min > 59 then raise exception '%: minute % out of range', j.jobname, v_min; end if;
      v_hour := split_part(j.schedule, ' ', 2);
      if t.hours <> 0 then
        if v_hour !~ '^\d+$' or v_hour::int + t.hours > 23 then raise exception '%: hour % cannot be shifted', j.jobname, v_hour; end if;
        v_hour := (v_hour::int + t.hours)::text;
      end if;
      v_sched := v_min::text || ' ' || v_hour || substr(j.schedule, length(split_part(j.schedule, ' ', 1)) + length(split_part(j.schedule, ' ', 2)) + 2);
      v_cmd := replace(j.command, '''' || t.tmpl || '''', '''' || t.city || '''');
      v_cmd := replace(v_cmd, 'city=' || t.tmpl, 'city=' || t.city);
      v_cmd := replace(v_cmd, '''' || t.tprefix || '''', '''' || t.prefix || '''');
      v_cmd := replace(v_cmd, '''' || t.ttz || '''', '''' || public._city_tz(t.city) || '''');
      if v_name like 'forecast-alert-%' then
        v_cmd := regexp_replace(v_cmd, ';\s*$', '')
          || format(E'\n  where exists (select 1 from public.territories t where t.id >= %L and t.id < %L and t.owner_id is not null and not t.is_deleted);', t.prefix, chr(ascii(t.prefix) + 1));
      end if;
      if not exists (select 1 from cron.job where jobname = v_name) then
        perform cron.schedule(v_name, v_sched, v_cmd);
      end if;
    end loop;
  end loop;
end
$cron$;

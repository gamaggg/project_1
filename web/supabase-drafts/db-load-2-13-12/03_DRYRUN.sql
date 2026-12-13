-- DRY RUN db-load-2-13-12 01+02: применяем оба, запускаем сторож, смотрим тревоги, откатываем исключением.
-- 13.12.2026 вечер: нагрузка на базу после 4-й волны городов (148 тыс. секторов).
-- 1) Помощники города без SET search_path: SQL-функция с SET не встраивается, и в условиях вида
--    «x like public._city_prefix(col) || '%'» она вызывалась на КАЖДОЙ строке (4,8 с на подсчёт секторов Батуми).
--    Тела функций и так ссылаются на public.city_config полностью, поэтому без SET они безопасны.
-- 2) Индекс по буквам города в коде сектора (B0543 -> 'B', CR0001 -> 'CR') + владелец: «сектора города» без полного прохода.
-- 3) Условия «t.id like <префикс> || '%'» по таблице секторов -> «substring(t.id, '^[A-Z]+') = <префикс>» (идут по индексу).
--    Буквы кода всегда равны префиксу города (проверено на всех 148 286 секторах 13.12.2026).
-- 4) _sync_achievements_for_user (после каждого улова): подсчёт секторов «владелец ИЛИ доля» шёл полным проходом
--    с подзапросом на каждую строку (3,9 с) -> объединение по индексам владельца и долей.
alter function public._city_prefix(text) reset search_path;
alter function public._city_tz(text) reset search_path;
alter function public._prefix_city(text) reset search_path;

create index if not exists territories_city_owner_idx on public.territories ((substring(id, '^[A-Z]+')), owner_id);

do $mig$
declare r record; v_def text; v_n int;
begin
  for r in select * from (values
    (0, 'public.onboarding_due', $o$t.id like public._city_prefix(o.city) || '%'$o$, $n$substring(t.id, '^[A-Z]+') = public._city_prefix(o.city)$n$, 1),
    (1, 'public.pick_hot_sectors', $o$t.id like v_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = v_prefix$n$, 1),
    (2, 'public.pick_hot_sectors', $o$f.id like v_prefix || '%'$o$, $n$substring(f.id, '^[A-Z]+') = v_prefix$n$, 1),
    (3, 'public._city_week_recap_more', $o$t.id like pfx.v || '%'$o$, $n$substring(t.id, '^[A-Z]+') = pfx.v$n$, 1),
    (4, 'public._weekly_sector_counts', $o$t.id like p_city_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = p_city_prefix$n$, 2),
    (5, 'public.get_clan', $o$t.id like v_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = v_prefix$n$, 1),
    (6, 'public.get_clan', $o$t2.id like v_prefix || '%'$o$, $n$substring(t2.id, '^[A-Z]+') = v_prefix$n$, 1),
    (7, 'public.list_clans', $o$t.id like (public._city_prefix(c.city)) || '%'$o$, $n$substring(t.id, '^[A-Z]+') = public._city_prefix(c.city)$n$, 1),
    (8, 'public.grant_guardian_awards', $o$t.id like p_city_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = p_city_prefix$n$, 1),
    (9, 'public.admin_set_territory_kind', $o$t.id like v_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = v_prefix$n$, 1),
    (10, 'public.buy_extra_challenge', $o$where id like v_prefix || '%' and is_deleted = false$o$, $n$where substring(id, '^[A-Z]+') = v_prefix and is_deleted = false$n$, 1),
    (11, 'public.swap_challenge', $o$where id like v_prefix || '%' and is_deleted = false$o$, $n$where substring(id, '^[A-Z]+') = v_prefix and is_deleted = false$n$, 1),
    (12, 'public.sync_my_challenges', $o$t2.id like v_prefix || '%'$o$, $n$substring(t2.id, '^[A-Z]+') = v_prefix$n$, 1),
    (13, 'public.compute_challenge_progress', $o$t.id like p_city_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = p_city_prefix$n$, 1),
    (14, 'public._clan_member_left_shares', $o$t.id like public._city_prefix(new.city) || '%'$o$, $n$substring(t.id, '^[A-Z]+') = public._city_prefix(new.city)$n$, 1),
    (15, 'public.submit_geo_guess', $o$id like public._city_prefix(v_city) || '%'$o$, $n$substring(id, '^[A-Z]+') = public._city_prefix(v_city)$n$, 1),
    (16, 'public.compute_challenge_progress', $o$and is_deleted = false and id like p_city_prefix || '%'$o$, $n$and is_deleted = false and substring(id, '^[A-Z]+') = p_city_prefix$n$, 1),
    (17, 'public._sync_achievements_for_user', $o$select count(*) into v_territories_count from public.territories t where t.is_deleted = false and (t.owner_id = p_user_id or exists (select 1 from public.territory_shares s where s.territory_id = t.id and s.user_id = p_user_id));$o$, $n$select count(*) into v_territories_count from (select t.id from public.territories t where t.owner_id = p_user_id and t.is_deleted = false union select s.territory_id from public.territory_shares s join public.territories t on t.id = s.territory_id and t.is_deleted = false where s.user_id = p_user_id) x;$n$, 1)
  ) v(ord, fn, old_txt, new_txt, cnt) order by ord loop
    v_def := pg_get_functiondef(r.fn::regproc);
    v_n := (length(v_def) - length(replace(v_def, r.old_txt, ''))) / length(r.old_txt);
    if v_n <> r.cnt then
      raise exception '%: expected % match(es), found % — function changed, stop', r.fn, r.cnt, v_n;
    end if;
    execute replace(v_def, r.old_txt, r.new_txt);
  end loop;
end
$mig$;

analyze public.territories;

-- 13.12.2026: ежедневный сторож скорости базы, чтобы перегрузка не копилась незаметно.
-- 1) Функции, которые выбирают сектора города через «id like <префикс> || '%'» (полный проход по 148 тыс. секторов).
-- 2) Запросы, которые за сутки в среднем шли дольше 1,5 с (не меньше 3 вызовов). Считается по разнице с прошлым
--    снимком pg_stat_statements (сама статистика не сбрасывается: её читает панель Supabase «Query Performance»).
-- Тревога приходит супер-админу в Telegram, как остальные (_system_alert), не чаще раза в сутки на вид.

create table if not exists public._perf_snapshot (
  queryid bigint primary key,
  calls bigint not null,
  total_ms double precision not null,
  taken_at timestamptz not null default now()
);
alter table public._perf_snapshot enable row level security;
revoke all on public._perf_snapshot from anon, authenticated;
grant all on public._perf_snapshot to service_role;

create or replace function public._perf_watch()
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_lint text;
  v_slow text;
  v_day text := to_char(now() at time zone 'Europe/Moscow', 'YYYY-MM-DD');
begin
  select string_agg(p.proname, ', ' order by p.proname) into v_lint
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.prokind = 'f'
    and p.proname <> '_perf_watch'
    and p.prosrc ~* '\mid\s+like\s+[^;]*\|\|\s*''%''';
  if v_lint is not null then
    perform public._system_alert('perf_lint:' || v_day,
      format(E'Скорость базы: функции выбирают сектора города полным проходом\nЧто случилось: %s ищут сектора города через «id like … %%» и перебирают все сектора всех городов. Так 13.12.2026 база не успевала отвечать.\n\nЧто сделать: попроси Claude заменить на поиск по индексу города (substring(id, ''^[A-Z]+'') = префикс).',
        v_lint));
  end if;

  with cur as (
    select s.queryid, sum(s.calls)::bigint as calls, sum(s.total_exec_time) as total_ms, min(s.query) as query
    from extensions.pg_stat_statements s
    join pg_roles r on r.oid = s.userid
    where r.rolname not in ('supabase_admin', 'supabase_auth_admin', 'supabase_storage_admin', 'supabase_read_only_user', 'pgbouncer')
    group by s.queryid
  ), d as (
    select c.query,
      case when p.queryid is null or p.calls > c.calls then c.calls else c.calls - p.calls end as dcalls,
      case when p.queryid is null or p.calls > c.calls then c.total_ms else c.total_ms - p.total_ms end as dms
    from cur c left join public._perf_snapshot p on p.queryid = c.queryid
  )
  select string_agg(x.name || ' — ' || x.avg_ms || ' мс в среднем (' || x.dcalls || ' раз)', E'\n' order by x.avg_ms desc)
  into v_slow
  from (
    select coalesce(substring(d.query from '"public"\."([a-z_0-9]+)"\('), substring(d.query from 'public\.([a-z_0-9]+)\('),
                    left(regexp_replace(d.query, '\s+', ' ', 'g'), 60)) as name,
      round(d.dms / d.dcalls)::int as avg_ms, d.dcalls
    from d
    where d.dcalls >= 3 and d.dms / d.dcalls > 1500
    order by d.dms / d.dcalls desc
    limit 8
  ) x;
  if v_slow is not null then
    perform public._system_alert('perf_slow:' || v_day,
      format(E'Скорость базы: медленные запросы за сутки\nЧто случилось:\n%s\n\nЧто сделать: попроси Claude разобрать эти запросы. Медленный запрос держит память, а на сервере Nano её мало.',
        v_slow));
  end if;

  delete from public._perf_snapshot;
  insert into public._perf_snapshot (queryid, calls, total_ms)
  select s.queryid, sum(s.calls), sum(s.total_exec_time)
  from extensions.pg_stat_statements s
  where s.queryid is not null
  group by s.queryid;
end;
$$;
revoke all on function public._perf_watch() from public, anon, authenticated;

-- (cron.schedule в прогоне пропущен)

select public._perf_watch();
do $f$ declare v text; begin
  select string_agg(n.payload->>'key' || ': ' || left(n.payload->>'text', 500), ' || ') into v
  from public.notifications n where n.kind = 'system_alert' and n.created_at >= now() and (n.payload->>'key') like 'perf_%';
  raise exception 'DRYRUN alerts=[%] lint_left=[%] snapshot_rows=%', coalesce(v, 'нет'),
    coalesce((select string_agg(proname, ',') from pg_proc where pronamespace = 'public'::regnamespace and prosrc ~* '\mid\s+like\s+[^;]*\|\|\s*''%''' and proname <> '_perf_watch'), 'нет'),
    (select count(*) from public._perf_snapshot);
end $f$;

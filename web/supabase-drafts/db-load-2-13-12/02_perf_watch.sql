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
  select string_agg(x.name || ' — ' || x.avg_ms || ' мс в среднем (' || public._ru_count(x.dcalls::int, 'раз', 'раза', 'раз') || ')', E'\n' order by x.avg_ms desc)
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

-- Первый снимок сразу: завтрашняя проверка считает только то, что случится после установки
-- (иначе пришла бы тревога о _sync_achievements_for_user, которую чинит 01).
insert into public._perf_snapshot (queryid, calls, total_ms)
select s.queryid, sum(s.calls), sum(s.total_exec_time)
from extensions.pg_stat_statements s
where s.queryid is not null
group by s.queryid
on conflict (queryid) do nothing;

-- 06:10 UTC = 09:10 по Москве, 10:10 по Батуми.
select cron.schedule('perf-watch', '10 6 * * *', 'select public._perf_watch();');

-- 13.12.2026: аналитика (app_events) хранится 90 дней + список «кто заходил хоть раз» навсегда. Решение владельца:
-- в статистике нужны неделя, 30 дней и «за всё время»; отдельные дни давно прошедших месяцев не нужны.
-- 90 дней = самая длинная кнопка периода на экране «Статистика» (7/30/90 дней), они остаются точными.
-- «Заходили за всё время» считается по public.app_visitors (одна строка на человека или устройство без входа,
-- тот же счёт, что «Заходили» за период): каждую ночь до удаления туда дописываются все, кто заходил.
-- Сейчас ничего не удаляется (данные с 06.10.2026); первое удаление ~04.01.2027.

set local lock_timeout = '5s';

create table if not exists public.app_visitors (
  visitor text primary key,          -- user_id, а без входа device_id (как «Заходили» в get_app_stats_range)
  user_id uuid,
  first_seen timestamptz not null,
  last_seen timestamptz not null
);
alter table public.app_visitors enable row level security;
revoke all on public.app_visitors from anon, authenticated;
grant all on public.app_visitors to service_role;

-- Дописать в список всех, кто заходил с момента p_since.
create or replace function public._app_visitors_refresh(p_since timestamptz)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.app_visitors as v (visitor, user_id, first_seen, last_seen)
  select coalesce(e.user_id::text, e.device_id::text), (array_agg(e.user_id) filter (where e.user_id is not null))[1],
         min(e.created_at), max(e.created_at)
  from public.app_events e
  where e.created_at >= p_since
  group by 1
  on conflict (visitor) do update
    set first_seen = least(v.first_seen, excluded.first_seen),
        last_seen = greatest(v.last_seen, excluded.last_seen);
$$;
revoke all on function public._app_visitors_refresh(timestamptz) from public, anon, authenticated;

-- Ночная задача: сначала дописать список (за 2 дня, с запасом), потом удалить записи старше 90 дней.
create or replace function public._app_events_retention()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public._app_visitors_refresh(now() - interval '2 days');
  delete from public.app_events where created_at < now() - interval '90 days';
end;
$$;
revoke all on function public._app_events_retention() from public, anon, authenticated;

-- Первое заполнение: все, кто есть в аналитике с 06.10.2026.
select public._app_visitors_refresh('-infinity');

-- «За всё время» на экране «Статистика»: список + сегодняшние заходы, которых в нём ещё нет.
do $mig$
declare v_def text := pg_get_functiondef('public.get_app_stats_range'::regproc);
  v_old text := $o$'players_total', (select count(*) from public.profiles)$o$;
  v_new text := $n$'players_total', (select count(*) from public.profiles),
        'ever_active', (select count(*) from (select v.visitor from public.app_visitors v union select coalesce(e.user_id::text, e.device_id::text) from public.app_events e where e.created_at > now() - interval '3 days') x),
        'ever_signed_in', (select count(*) from (select v.user_id from public.app_visitors v where v.user_id is not null union select e.user_id from public.app_events e where e.user_id is not null and e.created_at > now() - interval '3 days') x),
        'ever_since', (select min(v.first_seen) from public.app_visitors v)$n$;
begin
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'get_app_stats_range changed: players_total line not found exactly once';
  end if;
  execute replace(v_def, v_old, v_new);
end
$mig$;

-- 01:50 UTC — ночь и в Москве, и в Батуми; рядом с cron-history-cleanup (01:40).
select cron.schedule('analytics-retention', '50 1 * * *', 'select public._app_events_retention();');

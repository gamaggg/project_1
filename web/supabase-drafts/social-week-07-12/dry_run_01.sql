-- Прогон 01_social_requests.sql без следов: всё внутри блока, который заканчивается ошибкой.
do $$
declare n int;
begin
  create table if not exists public.social_requests (
    name       text primary key,
    token      text not null,
    expires_at timestamptz not null,
    updated_at timestamptz not null default now()
  );
  alter table public.social_requests enable row level security;
  revoke all on table public.social_requests from public, anon, authenticated;
  grant select, insert, update, delete on table public.social_requests to service_role;

  -- заявка как в requestWeek: короткий token 'pending' проходит
  insert into public.social_requests (name, token, expires_at) values ('week-request', 'pending', now() + interval '14 days')
    on conflict (name) do update set token = excluded.token, expires_at = excluded.expires_at, updated_at = now();
  -- Mac берёт её в работу, потом отмечает готовность
  update public.social_requests set token = 'working', expires_at = now() + interval '3 hours' where name = 'week-request';
  update public.social_requests set token = 'done:49' where name = 'week-request';
  -- пятничная отметка
  insert into public.social_requests (name, token, expires_at) values ('weekremind-2026-12-11', 'sent', now() + interval '1 day');
  select count(*) into n from public.social_requests;
  if n <> 2 then raise exception 'ожидалось 2 строки, есть %', n; end if;
  if (select token from public.social_requests where name = 'week-request') <> 'done:49' then raise exception 'token не обновился'; end if;
  -- клиентам закрыто
  if has_table_privilege('anon', 'public.social_requests', 'select') or has_table_privilege('authenticated', 'public.social_requests', 'select') then
    raise exception 'таблица открыта клиентам';
  end if;
  if not has_table_privilege('service_role', 'public.social_requests', 'insert') then raise exception 'нет прав у service_role'; end if;
  raise exception 'ПРОГОН ПРОЙДЕН (всё откатано): заявка pending → working → done:49, отметка пятницы, клиентам закрыто';
end $$;

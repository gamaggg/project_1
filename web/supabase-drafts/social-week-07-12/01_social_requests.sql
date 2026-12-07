-- Заявки бота соцсетей (07.12.2026). План: docs/10 Продукт/Продвижение в соцсетях.md
-- Зачем: заявку «посты на следующую неделю» (/неделя и пятничная автозаявка) код писал в social_tokens,
-- но там проверки name in ('threads','tiktok') и length(token) > 20 — запись молча отклонялась, бот отвечал «Принял»,
-- а Mac заявку не видел. Секреты и служебные отметки держим раздельно: новая таблица, social_tokens не трогаем.
-- Строки: 'week-request' (pending → working → done:<N> | failed:<why>), 'weekremind-<дата>' (пятничная проверка уже была).
-- Клиентам закрыта: читает и пишет только сервер (сервисная роль) и Mac-раннер через Supabase MCP.
set local lock_timeout = '3s';

create table if not exists public.social_requests (
  name       text primary key,
  token      text not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.social_requests enable row level security;
revoke all on table public.social_requests from public, anon, authenticated;
grant select, insert, update, delete on table public.social_requests to service_role;

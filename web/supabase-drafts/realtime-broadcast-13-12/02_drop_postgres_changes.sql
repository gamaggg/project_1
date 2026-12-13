-- 13.12.2026: убрать 5 таблиц из публикации supabase_realtime (старая подписка Postgres Changes).
-- Приложение с d3c7fd4 слушает рассылку (01_broadcast_triggers.sql); подключений по старой схеме на момент применения 0
-- (realtime.subscription пуста). Пустая публикация — опросу Realtime нечего читать: давно не обновлённая версия
-- приложения не запустит опрос снова, а живых обновлений у неё не будет до обновления (данные подтянутся при заходе).
alter publication supabase_realtime drop table public.territories, public.catches, public.notifications, public.catch_comments, public.clan_messages;

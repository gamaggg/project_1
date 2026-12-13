-- 13.12.2026: аналитика (app_events) хранится 60 дней. Решение владельца.
-- Сейчас удалится ~16,5 тыс. записей из 120 тыс. (всё до ~14.10.2026), дальше каждую ночь чистится то, что старше 60 дней.
-- Последствие: в админской статистике («Активные по дням», get_app_stats / get_app_stats_range) периоды старше 60 дней
-- покажут 0 активных; новые игроки и уловы считаются из других таблиц и не пострадают.
-- Место освобождается для повторного использования (обычный autovacuum), файл таблицы сразу не уменьшится.

set local lock_timeout = '5s';

delete from public.app_events where created_at < now() - interval '60 days';

-- 01:50 UTC — ночь и в Москве, и в Батуми; рядом с cron-history-cleanup (01:40).
select cron.schedule('analytics-retention', '50 1 * * *',
  $$delete from public.app_events where created_at < now() - interval '60 days'$$);

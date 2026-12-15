-- 02 · Сжать таблицу секторов после 01 (освободить место от углов, ~35 МБ, и пересобрать индексы).
-- VACUUM нельзя запускать в транзакции: не через apply_migration, а отдельной командой (execute_sql) или
-- одноразовой задачей pg_cron. Держит исключительную блокировку таблицы на всё время работы: карта, уловы и
-- задачи cron ждут. Поэтому ночью (00:15 UTC = 03:15 Москва, 04:15 Батуми и Тбилиси). Перед запуском на диске
-- нужно место под новую копию таблицы (~110 МБ; база 257 МБ из 500).
vacuum (full, analyze) public.territories;

-- Одноразово через pg_cron (запись о длительности будет в cron.job_run_details):
--   select cron.schedule('territories-vacuum-full-once', '15 0 16 12 *', 'vacuum (full, analyze) public.territories');
--   select cron.schedule('territories-vacuum-full-unschedule', '45 0 16 12 *',
--     $$select cron.unschedule('territories-vacuum-full-once'); select cron.unschedule('territories-vacuum-full-unschedule')$$);

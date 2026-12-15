-- 15.12.2026: system_health_tick (раз в 5 минут) и get_service_limits перебирают telegram_outbox целиком
-- (условия по created_at за час / за сутки, индекса по created_at нет): 97 мс из ~150 мс проверки здоровья.
create index if not exists telegram_outbox_created_idx on public.telegram_outbox (created_at);

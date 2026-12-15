-- ОТКАТ perf-15-12/02
drop index if exists public.telegram_outbox_created_idx;

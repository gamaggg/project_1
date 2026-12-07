-- Откат 01_giveaway.sql: убрать функцию и таблицу победителей (вместе с внесёнными итогами).
drop function if exists public.ny_giveaway_state();
drop table if exists public.ny_giveaway_winners;

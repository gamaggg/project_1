-- «Кругосветка»: кроны. Применять последним, после 01 и 00.
select cron.schedule('voyage-tick', '*/30 * * * *', 'select public.voyage_tick()');
select cron.schedule('voyage-settle', '0 12 * * 1', 'select public.voyage_settle_tick()');

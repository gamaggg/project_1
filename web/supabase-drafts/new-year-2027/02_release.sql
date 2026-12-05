-- Выпуск Нового года для всех. ПРИМЕНЕНА 05.12.2026 10:19 UTC (new_year_2027_02_release); повторный прогон перед ней — тот же 07_DRYRUN_release.sql + проверки паузы награды и скидки, всё прошло. До этого всё новое видит только
-- суперадмин. Календарь 5–31 декабря: игрок видит дверцы с дня выпуска (_ny_advent_first), более ранние даты не показываются.
-- Пробный прогон за обычного игрока: 07_DRYRUN_release.sql (05.12.2026, всё прошло).
update public.feature_release set released = true, released_at = now() where key = 'new_year';
update public.shop_items set released = true
 where id in ('bg_gl_salute', 'skin_ny_garland', 'skin_ny_snowflakes', 'skin_ny_ornament', 'frame_ny_garland', 'name_ny_frost');
update public.stars_products set released = true where id in ('bg_gl_salute', 'skin_ny_garland', 'frame_ny_garland', 'name_ny_frost', 'kit_ny');
-- Точка «новое» в магазине (кроме «Ёлочной игрушки»: её не купить).
insert into public.shop_novelties (id, added_at)
select id, now() from public.shop_items
 where id in ('bg_gl_salute', 'skin_ny_garland', 'skin_ny_snowflakes', 'frame_ny_garland', 'name_ny_frost')
on conflict (id) do update set added_at = excluded.added_at;
-- Дверцы, открытые суперадмином до выпуска для проверки, — заново (календарь начинается сегодня).
delete from public.ny_advent_claims;
-- Поздравление: 31.12 каждую минуту с 09:00 до 10:59 UTC (12:00–13:59 по Москве), по 50 игроков.
select cron.schedule('ny-greeting', '* 9-10 31 12 *', 'select public.ny_greeting_tick()');
-- После 16.01.2027 крон ничего не делает; снять его: 02_release_ROLLBACK.sql (последняя строка) или
-- select cron.unschedule('ny-greeting');

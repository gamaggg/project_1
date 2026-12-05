-- Откат 02_release.sql: снова только для суперадмина, кроны сняты. Начисленное игрокам остаётся у них.
update public.feature_release set released = false where key = 'new_year';
update public.shop_items set released = false
 where id in ('bg_gl_salute', 'skin_ny_garland', 'skin_ny_snowflakes', 'skin_ny_ornament', 'frame_ny_garland', 'name_ny_frost');
update public.stars_products set released = false where id in ('bg_gl_salute', 'skin_ny_garland', 'frame_ny_garland', 'name_ny_frost', 'kit_ny');
delete from public.shop_novelties where id in ('bg_gl_salute', 'skin_ny_garland', 'skin_ny_snowflakes', 'frame_ny_garland', 'name_ny_frost');
select cron.unschedule(jobid) from cron.job where jobname in ('ny-greeting');

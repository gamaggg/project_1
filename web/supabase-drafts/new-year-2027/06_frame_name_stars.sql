-- 06 (05.12.2026): рамка «Гирлянда» и имя «Иней» продаются за Звёзды, как остальные живые рамки и имена (по 100 ⭐).
-- За монеты их больше не купить (как у фона «Салют»: purchasable=false, price=3000).
-- До выпуска (02_release) видны только суперадмину: released=false, продажа до конца праздника (_ny_end()).
update public.shop_items set purchasable = false, price = 3000
 where id in ('frame_ny_garland', 'name_ny_frost');

insert into public.stars_products (id, kind, amount, item_id, stars, sort_order, active, released, title, item_ids, sale_until)
values
  ('frame_ny_garland', 'item', 0, 'frame_ny_garland', 100, 7, true, false, null, null, public._ny_end()),
  ('name_ny_frost',    'item', 0, 'name_ny_frost',    100, 8, true, false, null, null, public._ny_end())
on conflict (id) do update set stars = excluded.stars, active = true, sale_until = excluded.sale_until;

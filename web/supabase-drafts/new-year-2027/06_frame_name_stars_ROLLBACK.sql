-- Откат 06: рамка и имя снова за монеты (1100 и 700), товары за Звёзды убраны.
delete from public.stars_products where id in ('frame_ny_garland', 'name_ny_frost');
update public.shop_items set purchasable = true, price = 1100 where id = 'frame_ny_garland';
update public.shop_items set purchasable = true, price = 700 where id = 'name_ny_frost';

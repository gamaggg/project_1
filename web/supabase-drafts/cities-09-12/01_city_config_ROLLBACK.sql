-- Откат 01_city_config.sql. Сначала откатить 03 (сектора) и 04 (задания); профилей и кланов в этих
-- городах быть не должно (иначе внешний ключ не даст удалить строку — это и есть защита).
delete from public.challenges where id = 'dvustihiynik_baku'
  and not exists (select 1 from public.user_challenges uc where uc.challenge_id = 'dvustihiynik_baku');
delete from public.city_config where id in ('krasnodar', 'baku', 'ganja', 'qusar');

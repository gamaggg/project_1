-- Откат 03_city_config.sql. Сначала откатить сектора (04_territories_*); игроков и кланов в этих городах
-- быть не должно (внешний ключ не даст удалить строку — это и есть защита).
delete from public.challenges c where c.city_scope in ('tula', 'kaluga', 'tver', 'yaroslavl', 'ivanovo', 'vladimir', 'ryazan') and c.id like 'dvustihiynik\_%'
  and not exists (select 1 from public.user_challenges uc where uc.challenge_id = c.id);
delete from public.city_config where id in ('tula', 'kaluga', 'tver', 'yaroslavl', 'ivanovo', 'vladimir', 'ryazan');

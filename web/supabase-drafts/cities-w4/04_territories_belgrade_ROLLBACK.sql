-- Откат 04_territories_belgrade.sql: убрать сектора ZB0001…ZB0963, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZB0001' and t.id <= 'ZB0963' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

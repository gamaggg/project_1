-- Откат 04_territories_samsun.sql: убрать сектора CI0001…CI0638, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CI0001' and t.id <= 'CI0638' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

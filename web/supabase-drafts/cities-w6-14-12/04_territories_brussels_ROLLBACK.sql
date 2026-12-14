-- Откат 04_territories_brussels.sql: убрать сектора FC0001…FC1134, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FC0001' and t.id <= 'FC1134' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

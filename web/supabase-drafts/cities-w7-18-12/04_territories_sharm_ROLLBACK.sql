-- Откат 04_territories_sharm.sql: убрать сектора DON001…DON287, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DON001' and t.id <= 'DON287' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_zagreb.sql: убрать сектора JX0001…JX1806, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JX0001' and t.id <= 'JX1806' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_berlin.sql: убрать сектора FP0001…FP3306, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FP0001' and t.id <= 'FP3306' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

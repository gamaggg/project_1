-- Откат 04_territories_crimea.sql: убрать сектора CR0001…CR5522, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CR0001' and t.id <= 'CR5522' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

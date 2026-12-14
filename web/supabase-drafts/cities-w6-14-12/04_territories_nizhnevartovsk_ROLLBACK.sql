-- Откат 04_territories_nizhnevartovsk.sql: убрать сектора IO0001…IO5140, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IO0001' and t.id <= 'IO5140' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

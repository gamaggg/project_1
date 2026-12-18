-- Откат 04_territories_cairns.sql: убрать сектора DSJ001…DSJ796, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSJ001' and t.id <= 'DSJ796' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

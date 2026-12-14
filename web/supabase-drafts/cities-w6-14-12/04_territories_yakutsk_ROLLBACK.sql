-- Откат 04_territories_yakutsk.sql: убрать сектора IC0001…IC1863, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IC0001' and t.id <= 'IC1863' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

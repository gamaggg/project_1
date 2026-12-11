-- Откат 04_territories_stavropol.sql: убрать сектора CS0001…CS1628, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CS0001' and t.id <= 'CS1628' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

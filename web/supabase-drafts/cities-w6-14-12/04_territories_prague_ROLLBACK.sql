-- Откат 04_territories_prague.sql: убрать сектора LE0001…LE1406, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LE0001' and t.id <= 'LE1406' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

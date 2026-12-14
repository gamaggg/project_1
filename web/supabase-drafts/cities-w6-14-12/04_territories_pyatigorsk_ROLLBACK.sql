-- Откат 04_territories_pyatigorsk.sql: убрать сектора HG0001…HG1799, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HG0001' and t.id <= 'HG1799' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

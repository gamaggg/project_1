-- Откат 04_territories_ulyanovsk.sql: убрать сектора CU0001…CU1901, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CU0001' and t.id <= 'CU1901' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

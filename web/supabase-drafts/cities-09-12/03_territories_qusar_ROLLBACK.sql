-- Откат 03_territories_qusar.sql: убрать сектора Q0001…Q0296, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'Q0001' and t.id <= 'Q0296' and length(t.id) = 5 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

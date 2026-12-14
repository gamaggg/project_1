-- Откат 04_territories_vladimir.sql: убрать сектора DW0001…DW1959, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DW0001' and t.id <= 'DW1959' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

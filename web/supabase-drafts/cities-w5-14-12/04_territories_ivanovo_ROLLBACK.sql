-- Откат 04_territories_ivanovo.sql: убрать сектора DI0001…DI1513, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DI0001' and t.id <= 'DI1513' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

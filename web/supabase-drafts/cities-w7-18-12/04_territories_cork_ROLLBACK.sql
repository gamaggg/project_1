-- Откат 04_territories_cork.sql: убрать сектора DXCI0001…DXCI1937, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCI0001' and t.id <= 'DXCI1937' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

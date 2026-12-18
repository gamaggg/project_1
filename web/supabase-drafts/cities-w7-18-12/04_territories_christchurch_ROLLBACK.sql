-- Откат 04_territories_christchurch.sql: убрать сектора DXDX0001…DXDX1618, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXDX0001' and t.id <= 'DXDX1618' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

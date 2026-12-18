-- Откат 04_territories_toulouse.sql: убрать сектора DXGF0001…DXGF1485, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXGF0001' and t.id <= 'DXGF1485' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

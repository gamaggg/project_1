-- Откат 04_territories_edinburgh.sql: убрать сектора DXBI0001…DXBI1815, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBI0001' and t.id <= 'DXBI1815' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

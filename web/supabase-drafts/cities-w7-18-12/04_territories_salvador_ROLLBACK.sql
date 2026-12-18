-- Откат 04_territories_salvador.sql: убрать сектора DXAX0001…DXAX2235, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAX0001' and t.id <= 'DXAX2235' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

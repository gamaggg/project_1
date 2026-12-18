-- Откат 04_territories_anchorage.sql: убрать сектора DXFD0001…DXFD1760, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFD0001' and t.id <= 'DXFD1760' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

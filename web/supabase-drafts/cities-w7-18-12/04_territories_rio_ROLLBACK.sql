-- Откат 04_territories_rio.sql: убрать сектора DXAT0001…DXAT2009, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAT0001' and t.id <= 'DXAT2009' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_lombok.sql: убрать сектора DXCE0001…DXCE0942, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCE0001' and t.id <= 'DXCE0942' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

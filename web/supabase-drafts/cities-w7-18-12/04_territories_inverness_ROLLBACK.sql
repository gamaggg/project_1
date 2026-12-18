-- Откат 04_territories_inverness.sql: убрать сектора DXBL0001…DXBL2065, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBL0001' and t.id <= 'DXBL2065' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

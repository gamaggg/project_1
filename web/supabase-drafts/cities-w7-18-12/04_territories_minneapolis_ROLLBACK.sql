-- Откат 04_territories_minneapolis.sql: убрать сектора DXFJ0001…DXFJ3003, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFJ0001' and t.id <= 'DXFJ3003' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

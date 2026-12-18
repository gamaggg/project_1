-- Откат 04_territories_calgary.sql: убрать сектора DXCS0001…DXCS1570, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCS0001' and t.id <= 'DXCS1570' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

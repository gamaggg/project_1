-- Откат 04_territories_kotakinabalu.sql: убрать сектора DXIG0001…DXIG1419, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXIG0001' and t.id <= 'DXIG1419' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

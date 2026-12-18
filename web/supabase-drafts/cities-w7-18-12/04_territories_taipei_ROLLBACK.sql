-- Откат 04_territories_taipei.sql: убрать сектора DXHJ0001…DXHJ2862, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHJ0001' and t.id <= 'DXHJ2862' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

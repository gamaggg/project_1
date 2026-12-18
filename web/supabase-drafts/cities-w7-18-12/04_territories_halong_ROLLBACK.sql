-- Откат 04_territories_halong.sql: убрать сектора DXHK0001…DXHK2279, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHK0001' and t.id <= 'DXHK2279' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

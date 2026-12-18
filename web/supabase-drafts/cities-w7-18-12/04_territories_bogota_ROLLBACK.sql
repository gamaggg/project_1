-- Откат 04_territories_bogota.sql: убрать сектора DXDA0001…DXDA1572, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXDA0001' and t.id <= 'DXDA1572' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

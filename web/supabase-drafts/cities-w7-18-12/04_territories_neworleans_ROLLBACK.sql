-- Откат 04_territories_neworleans.sql: убрать сектора DXFB0001…DXFB7707, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFB0001' and t.id <= 'DXFB7707' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

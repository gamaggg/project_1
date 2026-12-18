-- Откат 04_territories_rosario.sql: убрать сектора DXAN0001…DXAN2751, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAN0001' and t.id <= 'DXAN2751' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

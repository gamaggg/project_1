-- Откат 04_territories_chicago.sql: убрать сектора DXEX0001…DXEX1936, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEX0001' and t.id <= 'DXEX1936' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_brisbane.sql: убрать сектора DXAC0001…DXAC2103, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAC0001' and t.id <= 'DXAC2103' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

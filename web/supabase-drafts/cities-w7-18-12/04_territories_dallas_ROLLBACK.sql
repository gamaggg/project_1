-- Откат 04_territories_dallas.sql: убрать сектора DXFL0001…DXFL3142, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFL0001' and t.id <= 'DXFL3142' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

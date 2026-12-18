-- Откат 04_territories_portland.sql: убрать сектора DXFK0001…DXFK2093, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFK0001' and t.id <= 'DXFK2093' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

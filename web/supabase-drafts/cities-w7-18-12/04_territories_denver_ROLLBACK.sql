-- Откат 04_territories_denver.sql: убрать сектора DXFI0001…DXFI1115, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFI0001' and t.id <= 'DXFI1115' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

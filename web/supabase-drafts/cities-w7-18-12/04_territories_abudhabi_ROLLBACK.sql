-- Откат 04_territories_abudhabi.sql: убрать сектора DXEC0001…DXEC1952, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEC0001' and t.id <= 'DXEC1952' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

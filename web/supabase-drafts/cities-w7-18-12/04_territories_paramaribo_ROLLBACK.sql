-- Откат 04_territories_paramaribo.sql: убрать сектора DXER0001…DXER1320, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXER0001' and t.id <= 'DXER1320' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

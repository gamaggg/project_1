-- Откат 04_territories_saltlake.sql: убрать сектора DXFR0001…DXFR1398, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFR0001' and t.id <= 'DXFR1398' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

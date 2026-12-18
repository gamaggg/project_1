-- Откат 04_territories_london.sql: убрать сектора DXBE0001…DXBE2545, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBE0001' and t.id <= 'DXBE2545' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

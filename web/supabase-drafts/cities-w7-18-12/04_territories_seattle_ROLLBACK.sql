-- Откат 04_territories_seattle.sql: убрать сектора DXEW0001…DXEW2842, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEW0001' and t.id <= 'DXEW2842' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_fortaleza.sql: убрать сектора DXBA0001…DXBA1328, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBA0001' and t.id <= 'DXBA1328' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

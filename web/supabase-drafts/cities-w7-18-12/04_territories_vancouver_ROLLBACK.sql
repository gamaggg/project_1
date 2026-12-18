-- Откат 04_territories_vancouver.sql: убрать сектора DXCQ0001…DXCQ1823, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCQ0001' and t.id <= 'DXCQ1823' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

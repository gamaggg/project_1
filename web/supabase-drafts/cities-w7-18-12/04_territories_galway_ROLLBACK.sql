-- Откат 04_territories_galway.sql: убрать сектора DXCH0001…DXCH1852, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCH0001' and t.id <= 'DXCH1852' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_nosybe.sql: убрать сектора DXDI0001…DXDI1323, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXDI0001' and t.id <= 'DXDI1323' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_panama.sql: убрать сектора DXEH0001…DXEH1783, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEH0001' and t.id <= 'DXEH1783' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

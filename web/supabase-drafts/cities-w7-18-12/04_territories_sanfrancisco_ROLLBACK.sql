-- Откат 04_territories_sanfrancisco.sql: убрать сектора DXEV0001…DXEV1977, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEV0001' and t.id <= 'DXEV1977' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

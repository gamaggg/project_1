-- Откат 04_territories_sanya.sql: убрать сектора DXIF0001…DXIF1000, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXIF0001' and t.id <= 'DXIF1000' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

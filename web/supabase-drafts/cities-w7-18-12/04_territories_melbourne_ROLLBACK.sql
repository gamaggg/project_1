-- Откат 04_territories_melbourne.sql: убрать сектора DXAB0001…DXAB1009, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAB0001' and t.id <= 'DXAB1009' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

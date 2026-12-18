-- Откат 04_territories_hakodate.sql: убрать сектора DXHC0001…DXHC0991, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHC0001' and t.id <= 'DXHC0991' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

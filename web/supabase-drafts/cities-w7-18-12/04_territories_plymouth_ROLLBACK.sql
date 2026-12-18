-- Откат 04_territories_plymouth.sql: убрать сектора DXBN0001…DXBN1739, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBN0001' and t.id <= 'DXBN1739' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

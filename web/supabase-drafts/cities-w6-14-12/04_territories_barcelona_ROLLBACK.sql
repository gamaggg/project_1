-- Откат 04_territories_barcelona.sql: убрать сектора WO0001…WO0631, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WO0001' and t.id <= 'WO0631' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_athens.sql: убрать сектора WE0001…WE0737, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WE0001' and t.id <= 'WE0737' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

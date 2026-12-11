-- Откат 04_territories_kharkiv.sql: убрать сектора WK0001…WK1916, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WK0001' and t.id <= 'WK1916' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

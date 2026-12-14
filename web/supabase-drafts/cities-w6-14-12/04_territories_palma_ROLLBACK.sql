-- Откат 04_territories_palma.sql: убрать сектора WU0001…WU0596, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WU0001' and t.id <= 'WU0596' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

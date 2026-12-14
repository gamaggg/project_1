-- Откат 04_territories_turin.sql: убрать сектора WW0001…WW1394, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WW0001' and t.id <= 'WW1394' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

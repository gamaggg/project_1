-- Откат 04_territories_chelyabinsk.sql: убрать сектора DC0001…DC2494, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DC0001' and t.id <= 'DC2494' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

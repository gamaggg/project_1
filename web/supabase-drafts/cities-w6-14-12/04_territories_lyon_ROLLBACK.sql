-- Откат 04_territories_lyon.sql: убрать сектора JI0001…JI1463, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JI0001' and t.id <= 'JI1463' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

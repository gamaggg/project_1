-- Откат 04_territories_nice.sql: убрать сектора JJ0001…JJ1101, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JJ0001' and t.id <= 'JJ1101' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

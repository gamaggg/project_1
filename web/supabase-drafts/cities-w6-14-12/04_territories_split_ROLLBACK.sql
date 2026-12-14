-- Откат 04_territories_split.sql: убрать сектора JQ0001…JQ1213, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JQ0001' and t.id <= 'JQ1213' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

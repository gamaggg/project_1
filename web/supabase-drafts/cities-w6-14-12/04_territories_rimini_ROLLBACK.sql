-- Откат 04_territories_rimini.sql: убрать сектора XG0001…XG1767, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XG0001' and t.id <= 'XG1767' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

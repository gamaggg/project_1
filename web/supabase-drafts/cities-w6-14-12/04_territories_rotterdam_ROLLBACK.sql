-- Откат 04_territories_rotterdam.sql: убрать сектора XW0001…XW3820, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XW0001' and t.id <= 'XW3820' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

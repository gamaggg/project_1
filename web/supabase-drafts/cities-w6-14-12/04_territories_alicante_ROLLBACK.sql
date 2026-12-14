-- Откат 04_territories_alicante.sql: убрать сектора WQ0001…WQ0834, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WQ0001' and t.id <= 'WQ0834' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

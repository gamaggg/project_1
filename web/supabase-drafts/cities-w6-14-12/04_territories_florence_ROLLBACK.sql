-- Откат 04_territories_florence.sql: убрать сектора WY0001…WY0916, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WY0001' and t.id <= 'WY0916' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

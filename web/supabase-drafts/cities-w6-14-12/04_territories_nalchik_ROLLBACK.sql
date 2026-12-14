-- Откат 04_territories_nalchik.sql: убрать сектора HH0001…HH1442, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HH0001' and t.id <= 'HH1442' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

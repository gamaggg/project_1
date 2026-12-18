-- Откат 04_territories_famagusta.sql: убрать сектора DOJ001…DOJ260, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOJ001' and t.id <= 'DOJ260' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

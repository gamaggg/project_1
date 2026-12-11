-- Откат 04_territories_tallinn.sql: убрать сектора XT0001…XT1470, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XT0001' and t.id <= 'XT1470' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

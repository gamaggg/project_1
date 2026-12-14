-- Откат 04_territories_szeged.sql: убрать сектора FI0001…FI0791, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FI0001' and t.id <= 'FI0791' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

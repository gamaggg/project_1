-- Откат 04_territories_gothenburg.sql: убрать сектора LM0001…LM2810, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LM0001' and t.id <= 'LM2810' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

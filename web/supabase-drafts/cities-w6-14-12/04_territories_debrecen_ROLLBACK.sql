-- Откат 04_territories_debrecen.sql: убрать сектора FH0001…FH0780, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FH0001' and t.id <= 'FH0780' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

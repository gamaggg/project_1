-- Откат 04_territories_hcmc.sql: убрать сектора FN0001…FN5241, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FN0001' and t.id <= 'FN5241' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

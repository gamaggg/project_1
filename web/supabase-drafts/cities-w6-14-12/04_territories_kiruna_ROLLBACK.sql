-- Откат 04_territories_kiruna.sql: убрать сектора LN0001…LN1739, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LN0001' and t.id <= 'LN1739' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_astana.sql: убрать сектора JN0001…JN1352, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JN0001' and t.id <= 'JN1352' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_rijeka.sql: убрать сектора JV0001…JV0849, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JV0001' and t.id <= 'JV0849' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

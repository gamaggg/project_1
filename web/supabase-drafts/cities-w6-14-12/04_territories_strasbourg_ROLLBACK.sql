-- Откат 04_territories_strasbourg.sql: убрать сектора JG0001…JG2346, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JG0001' and t.id <= 'JG2346' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

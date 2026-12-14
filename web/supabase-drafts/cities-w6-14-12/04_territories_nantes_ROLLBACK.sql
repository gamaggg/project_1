-- Откат 04_territories_nantes.sql: убрать сектора JM0001…JM1494, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JM0001' and t.id <= 'JM1494' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

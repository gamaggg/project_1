-- Откат 04_territories_rovaniemi.sql: убрать сектора JC0001…JC2076, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JC0001' and t.id <= 'JC2076' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

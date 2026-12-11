-- Откат 04_territories_aktau.sql: убрать сектора JK0001…JK0465, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JK0001' and t.id <= 'JK0465' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

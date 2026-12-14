-- Откат 04_territories_magadan.sql: убрать сектора IB0001…IB1772, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IB0001' and t.id <= 'IB1772' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

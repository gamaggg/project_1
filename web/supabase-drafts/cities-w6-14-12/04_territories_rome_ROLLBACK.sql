-- Откат 04_territories_rome.sql: убрать сектора XA0001…XA1465, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XA0001' and t.id <= 'XA1465' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

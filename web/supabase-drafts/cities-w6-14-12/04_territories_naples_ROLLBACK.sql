-- Откат 04_territories_naples.sql: убрать сектора XB0001…XB1297, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XB0001' and t.id <= 'XB1297' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

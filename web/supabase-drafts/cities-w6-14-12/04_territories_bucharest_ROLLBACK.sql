-- Откат 04_territories_bucharest.sql: убрать сектора ZR0001…ZR2397, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZR0001' and t.id <= 'ZR2397' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

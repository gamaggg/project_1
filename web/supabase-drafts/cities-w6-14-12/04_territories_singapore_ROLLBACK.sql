-- Откат 04_territories_singapore.sql: убрать сектора ZT0001…ZT2513, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZT0001' and t.id <= 'ZT2513' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

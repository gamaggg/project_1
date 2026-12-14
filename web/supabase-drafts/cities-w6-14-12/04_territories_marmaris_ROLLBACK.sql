-- Откат 04_territories_marmaris.sql: убрать сектора LX0001…LX1303, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LX0001' and t.id <= 'LX1303' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

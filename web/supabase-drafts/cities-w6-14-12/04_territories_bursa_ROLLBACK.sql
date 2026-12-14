-- Откат 04_territories_bursa.sql: убрать сектора CK0001…CK0633, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CK0001' and t.id <= 'CK0633' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

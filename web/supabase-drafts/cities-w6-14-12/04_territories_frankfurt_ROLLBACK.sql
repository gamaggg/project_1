-- Откат 04_territories_frankfurt.sql: убрать сектора FS0001…FS1419, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FS0001' and t.id <= 'FS1419' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

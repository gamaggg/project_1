-- Откат 04_territories_nhatrang.sql: убрать сектора FM0001…FM1332, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FM0001' and t.id <= 'FM1332' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_eilat.sql: убрать сектора DOA001…DOA088, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOA001' and t.id <= 'DOA088' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_sarajevo.sql: убрать сектора FF0001…FF0989, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FF0001' and t.id <= 'FF0989' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

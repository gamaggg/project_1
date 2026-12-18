-- Откат 04_territories_marrakesh.sql: убрать сектора DOM001…DOM285, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOM001' and t.id <= 'DOM285' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

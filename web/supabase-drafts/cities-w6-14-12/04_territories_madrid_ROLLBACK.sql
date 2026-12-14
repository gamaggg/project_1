-- Откат 04_territories_madrid.sql: убрать сектора WT0001…WT1110, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WT0001' and t.id <= 'WT1110' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

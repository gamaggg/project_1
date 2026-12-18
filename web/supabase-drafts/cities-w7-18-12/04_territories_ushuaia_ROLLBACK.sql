-- Откат 04_territories_ushuaia.sql: убрать сектора DSO001…DSO834, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSO001' and t.id <= 'DSO834' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

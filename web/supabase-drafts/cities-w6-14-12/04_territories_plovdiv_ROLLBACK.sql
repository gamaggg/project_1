-- Откат 04_territories_plovdiv.sql: убрать сектора FD0001…FD1288, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FD0001' and t.id <= 'FD1288' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

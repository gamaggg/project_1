-- Откат 04_territories_budapest.sql: убрать сектора FG0001…FG1234, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FG0001' and t.id <= 'FG1234' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

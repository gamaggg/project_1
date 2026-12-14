-- Откат 04_territories_danang.sql: убрать сектора FJ0001…FJ1551, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FJ0001' and t.id <= 'FJ1551' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

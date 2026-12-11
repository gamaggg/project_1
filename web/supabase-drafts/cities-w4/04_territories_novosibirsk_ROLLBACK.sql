-- Откат 04_territories_novosibirsk.sql: убрать сектора HN0001…HN3374, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HN0001' and t.id <= 'HN3374' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

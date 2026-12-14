-- Откат 04_territories_vlore.sql: убрать сектора HY0001…HY1201, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HY0001' and t.id <= 'HY1201' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

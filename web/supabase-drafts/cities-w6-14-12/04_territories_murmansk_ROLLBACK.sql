-- Откат 04_territories_murmansk.sql: убрать сектора IF0001…IF4345, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IF0001' and t.id <= 'IF4345' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

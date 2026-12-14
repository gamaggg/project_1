-- Откат 04_territories_cherepovets.sql: убрать сектора IW0001…IW1906, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IW0001' and t.id <= 'IW1906' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_seville.sql: убрать сектора WS0001…WS1218, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WS0001' and t.id <= 'WS1218' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

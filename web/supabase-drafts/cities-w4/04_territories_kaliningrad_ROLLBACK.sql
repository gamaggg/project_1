-- Откат 04_territories_kaliningrad.sql: убрать сектора DB0001…DB1966, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DB0001' and t.id <= 'DB1966' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_krasnoyarsk.sql: убрать сектора HK0001…HK3534, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HK0001' and t.id <= 'HK3534' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

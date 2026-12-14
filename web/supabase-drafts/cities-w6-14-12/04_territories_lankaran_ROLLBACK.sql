-- Откат 04_territories_lankaran.sql: убрать сектора HS0001…HS0492, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HS0001' and t.id <= 'HS0492' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

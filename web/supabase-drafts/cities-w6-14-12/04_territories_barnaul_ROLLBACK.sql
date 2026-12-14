-- Откат 04_territories_barnaul.sql: убрать сектора IL0001…IL3989, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IL0001' and t.id <= 'IL3989' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

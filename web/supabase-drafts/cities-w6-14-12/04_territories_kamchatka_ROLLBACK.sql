-- Откат 04_territories_kamchatka.sql: убрать сектора IA0001…IA2040, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IA0001' and t.id <= 'IA2040' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

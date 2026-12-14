-- Откат 04_territories_bryansk.sql: убрать сектора HA0001…HA1663, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HA0001' and t.id <= 'HA1663' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

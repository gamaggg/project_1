-- Откат 04_territories_cheboksary.sql: убрать сектора CC0001…CC2041, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CC0001' and t.id <= 'CC2041' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

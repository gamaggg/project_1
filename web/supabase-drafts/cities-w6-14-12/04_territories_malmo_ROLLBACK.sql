-- Откат 04_territories_malmo.sql: убрать сектора LL0001…LL0869, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LL0001' and t.id <= 'LL0869' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

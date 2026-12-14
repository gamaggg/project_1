-- Откат 04_territories_hamburg.sql: убрать сектора FV0001…FV3307, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FV0001' and t.id <= 'FV3307' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

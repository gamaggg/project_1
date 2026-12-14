-- Откат 04_territories_alanya.sql: убрать сектора CQ0001…CQ0471, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CQ0001' and t.id <= 'CQ0471' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

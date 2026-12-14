-- Откат 04_territories_sofia.sql: убрать сектора FE0001…FE2079, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FE0001' and t.id <= 'FE2079' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

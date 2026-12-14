-- Откат 04_territories_rhodes.sql: убрать сектора FY0001…FY0191, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FY0001' and t.id <= 'FY0191' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

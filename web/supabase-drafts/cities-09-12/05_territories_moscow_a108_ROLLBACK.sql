-- Откат 05_territories_moscow_a108.sql: убрать сектора M10001…M15244, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'M10001' and t.id <= 'M15244' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

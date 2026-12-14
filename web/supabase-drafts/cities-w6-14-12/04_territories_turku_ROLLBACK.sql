-- Откат 04_territories_turku.sql: убрать сектора JE0001…JE4510, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JE0001' and t.id <= 'JE4510' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

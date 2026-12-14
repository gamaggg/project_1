-- Откат 04_territories_tambov.sql: убрать сектора HD0001…HD2024, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HD0001' and t.id <= 'HD2024' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

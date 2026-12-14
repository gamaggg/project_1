-- Откат 04_territories_bangkok.sql: убрать сектора DJ0001…DJ3677, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DJ0001' and t.id <= 'DJ3677' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

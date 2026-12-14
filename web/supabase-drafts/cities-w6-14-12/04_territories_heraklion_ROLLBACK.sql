-- Откат 04_territories_heraklion.sql: убрать сектора WH0001…WH0675, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WH0001' and t.id <= 'WH0675' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

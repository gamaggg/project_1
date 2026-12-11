-- Откат 04_territories_lviv.sql: убрать сектора WL0001…WL1322, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WL0001' and t.id <= 'WL1322' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

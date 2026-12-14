-- Откат 04_territories_kemer.sql: убрать сектора LR0001…LR0084, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LR0001' and t.id <= 'LR0084' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

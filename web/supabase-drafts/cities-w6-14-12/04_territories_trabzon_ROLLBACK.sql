-- Откат 04_territories_trabzon.sql: убрать сектора CH0001…CH0400, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CH0001' and t.id <= 'CH0400' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

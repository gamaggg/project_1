-- Откат 04_territories_vladikavkaz.sql: убрать сектора HJ0001…HJ1549, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HJ0001' and t.id <= 'HJ1549' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

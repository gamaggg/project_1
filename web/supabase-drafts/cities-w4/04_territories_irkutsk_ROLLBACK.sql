-- Откат 04_territories_irkutsk.sql: убрать сектора HI0001…HI2602, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HI0001' and t.id <= 'HI2602' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

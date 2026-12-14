-- Откат 04_territories_kursk.sql: убрать сектора HB0001…HB1325, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HB0001' and t.id <= 'HB1325' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

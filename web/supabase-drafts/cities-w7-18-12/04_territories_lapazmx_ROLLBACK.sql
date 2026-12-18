-- Откат 04_territories_lapazmx.sql: убрать сектора DOW001…DOW366, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOW001' and t.id <= 'DOW366' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

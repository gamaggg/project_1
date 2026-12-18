-- Откат 04_territories_mardelplata.sql: убрать сектора DOV001…DOV366, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOV001' and t.id <= 'DOV366' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

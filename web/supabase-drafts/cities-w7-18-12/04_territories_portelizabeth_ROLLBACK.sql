-- Откат 04_territories_portelizabeth.sql: убрать сектора DSG001…DSG735, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSG001' and t.id <= 'DSG735' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

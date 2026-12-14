-- Откат 04_territories_ulanude.sql: убрать сектора IJ0001…IJ1573, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IJ0001' and t.id <= 'IJ1573' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

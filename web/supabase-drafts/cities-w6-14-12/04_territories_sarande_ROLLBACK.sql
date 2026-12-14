-- Откат 04_territories_sarande.sql: убрать сектора HX0001…HX0403, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HX0001' and t.id <= 'HX0403' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

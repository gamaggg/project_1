-- Откат 04_territories_surgut.sql: убрать сектора IN0001…IN5150, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IN0001' and t.id <= 'IN5150' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_salekhard.sql: убрать сектора IQ0001…IQ5456, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IQ0001' and t.id <= 'IQ5456' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

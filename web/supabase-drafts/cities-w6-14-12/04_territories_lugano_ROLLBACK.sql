-- Откат 04_territories_lugano.sql: убрать сектора LJ0001…LJ1069, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LJ0001' and t.id <= 'LJ1069' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

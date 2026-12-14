-- Откат 04_territories_szczecin.sql: убрать сектора ZJ0001…ZJ2205, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZJ0001' and t.id <= 'ZJ2205' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

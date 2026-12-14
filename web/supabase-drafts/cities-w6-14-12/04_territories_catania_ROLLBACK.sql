-- Откат 04_territories_catania.sql: убрать сектора XD0001…XD0840, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XD0001' and t.id <= 'XD0840' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

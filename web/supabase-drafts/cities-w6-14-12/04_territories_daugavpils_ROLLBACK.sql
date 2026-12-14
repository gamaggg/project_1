-- Откат 04_territories_daugavpils.sql: убрать сектора XJ0001…XJ1486, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XJ0001' and t.id <= 'XJ1486' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

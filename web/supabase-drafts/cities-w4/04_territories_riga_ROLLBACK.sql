-- Откат 04_territories_riga.sql: убрать сектора XR0001…XR2074, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XR0001' and t.id <= 'XR2074' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

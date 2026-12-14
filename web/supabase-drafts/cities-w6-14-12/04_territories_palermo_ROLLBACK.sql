-- Откат 04_territories_palermo.sql: убрать сектора XE0001…XE0692, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XE0001' and t.id <= 'XE0692' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

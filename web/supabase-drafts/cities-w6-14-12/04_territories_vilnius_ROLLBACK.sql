-- Откат 04_territories_vilnius.sql: убрать сектора XM0001…XM2384, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XM0001' and t.id <= 'XM2384' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

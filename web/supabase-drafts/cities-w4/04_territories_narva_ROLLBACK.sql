-- Откат 04_territories_narva.sql: убрать сектора XN0001…XN1001, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XN0001' and t.id <= 'XN1001' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

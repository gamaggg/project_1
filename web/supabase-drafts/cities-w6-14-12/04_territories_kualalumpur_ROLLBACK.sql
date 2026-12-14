-- Откат 04_territories_kualalumpur.sql: убрать сектора XQ0001…XQ3597, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XQ0001' and t.id <= 'XQ3597' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

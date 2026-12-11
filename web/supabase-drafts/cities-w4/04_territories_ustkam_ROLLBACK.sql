-- Откат 04_territories_ustkam.sql: убрать сектора JU0001…JU1885, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JU0001' and t.id <= 'JU1885' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

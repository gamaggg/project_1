-- Откат 04_territories_kosice.sql: убрать сектора ZV0001…ZV0983, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZV0001' and t.id <= 'ZV0983' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

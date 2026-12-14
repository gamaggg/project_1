-- Откат 04_territories_finike.sql: убрать сектора LU0001…LU0246, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LU0001' and t.id <= 'LU0246' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

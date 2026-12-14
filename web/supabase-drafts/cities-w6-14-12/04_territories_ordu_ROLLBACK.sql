-- Откат 04_territories_ordu.sql: убрать сектора LQ0001…LQ0564, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LQ0001' and t.id <= 'LQ0564' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

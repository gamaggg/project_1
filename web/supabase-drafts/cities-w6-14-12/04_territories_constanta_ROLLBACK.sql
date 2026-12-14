-- Откат 04_territories_constanta.sql: убрать сектора ZQ0001…ZQ0851, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZQ0001' and t.id <= 'ZQ0851' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

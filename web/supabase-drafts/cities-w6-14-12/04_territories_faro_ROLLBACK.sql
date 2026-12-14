-- Откат 04_territories_faro.sql: убрать сектора ZK0001…ZK0571, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZK0001' and t.id <= 'ZK0571' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

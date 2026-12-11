-- Откат 04_territories_perm.sql: убрать сектора DP0001…DP4400, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DP0001' and t.id <= 'DP4400' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

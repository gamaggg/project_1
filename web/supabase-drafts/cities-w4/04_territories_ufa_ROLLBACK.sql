-- Откат 04_territories_ufa.sql: убрать сектора DU0001…DU3772, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DU0001' and t.id <= 'DU3772' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

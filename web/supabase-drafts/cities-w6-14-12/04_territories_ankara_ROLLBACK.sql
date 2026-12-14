-- Откат 04_territories_ankara.sql: убрать сектора DM0001…DM0501, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DM0001' and t.id <= 'DM0501' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

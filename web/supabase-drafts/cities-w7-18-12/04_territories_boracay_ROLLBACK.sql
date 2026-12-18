-- Откат 04_territories_boracay.sql: убрать сектора DQQ001…DQQ604, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQQ001' and t.id <= 'DQQ604' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

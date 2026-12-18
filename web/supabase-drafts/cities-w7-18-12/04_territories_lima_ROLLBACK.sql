-- Откат 04_territories_lima.sql: убрать сектора DQP001…DQP603, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQP001' and t.id <= 'DQP603' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_montegobay.sql: убрать сектора DQN001…DQN520, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQN001' and t.id <= 'DQN520' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

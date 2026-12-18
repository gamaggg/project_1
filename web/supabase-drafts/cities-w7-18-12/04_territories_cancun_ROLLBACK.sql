-- Откат 04_territories_cancun.sql: убрать сектора DQI001…DQI491, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQI001' and t.id <= 'DQI491' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

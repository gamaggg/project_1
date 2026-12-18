-- Откат 04_territories_sousse.sql: убрать сектора DQA001…DQA380, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQA001' and t.id <= 'DQA380' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

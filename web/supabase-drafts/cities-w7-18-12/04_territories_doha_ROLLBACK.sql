-- Откат 04_territories_doha.sql: убрать сектора DQH001…DQH464, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQH001' and t.id <= 'DQH464' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

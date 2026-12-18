-- Откат 04_territories_varadero.sql: убрать сектора DQW001…DQW654, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQW001' and t.id <= 'DQW654' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_ibiza.sql: убрать сектора DQM001…DQM520, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQM001' and t.id <= 'DQM520' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

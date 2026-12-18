-- Откат 04_territories_tiberias.sql: убрать сектора DQF001…DQF451, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQF001' and t.id <= 'DQF451' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

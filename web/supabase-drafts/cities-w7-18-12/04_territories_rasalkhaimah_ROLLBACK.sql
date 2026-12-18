-- Откат 04_territories_rasalkhaimah.sql: убрать сектора DQD001…DQD411, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQD001' and t.id <= 'DQD411' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

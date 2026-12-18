-- Откат 04_territories_galapagos.sql: убрать сектора DQE001…DQE445, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQE001' and t.id <= 'DQE445' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

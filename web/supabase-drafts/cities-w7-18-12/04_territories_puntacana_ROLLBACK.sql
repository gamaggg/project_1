-- Откат 04_territories_puntacana.sql: убрать сектора DQK001…DQK497, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQK001' and t.id <= 'DQK497' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

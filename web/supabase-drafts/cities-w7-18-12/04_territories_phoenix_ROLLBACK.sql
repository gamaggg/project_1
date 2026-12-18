-- Откат 04_territories_phoenix.sql: убрать сектора DQC001…DQC405, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQC001' and t.id <= 'DQC405' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

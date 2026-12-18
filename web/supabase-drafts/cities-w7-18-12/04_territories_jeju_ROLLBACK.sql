-- Откат 04_territories_jeju.sql: убрать сектора DQU001…DQU642, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQU001' and t.id <= 'DQU642' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

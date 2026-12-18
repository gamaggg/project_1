-- Откат 04_territories_roatan.sql: убрать сектора DQT001…DQT640, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQT001' and t.id <= 'DQT640' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

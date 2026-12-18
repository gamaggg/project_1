-- Откат 04_territories_valparaiso.sql: убрать сектора DQY001…DQY688, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQY001' and t.id <= 'DQY688' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

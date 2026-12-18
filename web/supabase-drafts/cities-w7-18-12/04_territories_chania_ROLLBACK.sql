-- Откат 04_territories_chania.sql: убрать сектора DQV001…DQV647, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQV001' and t.id <= 'DQV647' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

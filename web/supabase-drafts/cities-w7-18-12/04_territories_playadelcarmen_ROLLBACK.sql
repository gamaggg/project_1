-- Откат 04_territories_playadelcarmen.sql: убрать сектора DQB001…DQB394, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQB001' and t.id <= 'DQB394' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

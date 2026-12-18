-- Откат 04_territories_puertovallarta.sql: убрать сектора DQX001…DQX679, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DQX001' and t.id <= 'DQX679' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_kiel.sql: убрать сектора FW0001…FW1757, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FW0001' and t.id <= 'FW1757' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

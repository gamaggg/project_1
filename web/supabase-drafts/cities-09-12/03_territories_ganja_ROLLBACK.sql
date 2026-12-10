-- Откат 03_territories_ganja.sql: убрать сектора G0001…G1241, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'G0001' and t.id <= 'G1241' and length(t.id) = 5 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

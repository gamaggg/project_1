-- Откат 04_territories_munich.sql: убрать сектора FU0001…FU1707, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FU0001' and t.id <= 'FU1707' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 03_territories_krasnodar.sql: убрать сектора R0001…R3820, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'R0001' and t.id <= 'R3820' and length(t.id) = 5 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

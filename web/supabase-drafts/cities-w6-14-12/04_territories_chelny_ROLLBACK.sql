-- Откат 04_territories_chelny.sql: убрать сектора IS0001…IS2232, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IS0001' and t.id <= 'IS2232' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

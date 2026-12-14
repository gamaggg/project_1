-- Откат 04_territories_sinop.sql: убрать сектора CJ0001…CJ0629, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CJ0001' and t.id <= 'CJ0629' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

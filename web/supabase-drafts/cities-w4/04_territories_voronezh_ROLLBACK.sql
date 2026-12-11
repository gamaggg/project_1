-- Откат 04_territories_voronezh.sql: убрать сектора CW0001…CW2603, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CW0001' and t.id <= 'CW2603' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

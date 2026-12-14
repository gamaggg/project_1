-- Откат 04_territories_salzburg.sql: убрать сектора HP0001…HP1019, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HP0001' and t.id <= 'HP1019' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

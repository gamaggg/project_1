-- Откат 04_territories_valencia.sql: убрать сектора WP0001…WP0722, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WP0001' and t.id <= 'WP0722' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_milan.sql: убрать сектора WV0001…WV1526, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WV0001' and t.id <= 'WV1526' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

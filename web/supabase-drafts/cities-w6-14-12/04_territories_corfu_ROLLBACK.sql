-- Откат 04_territories_corfu.sql: убрать сектора DD0001…DD0767, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DD0001' and t.id <= 'DD0767' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

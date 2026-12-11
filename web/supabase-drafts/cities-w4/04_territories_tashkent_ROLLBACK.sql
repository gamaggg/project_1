-- Откат 04_territories_tashkent.sql: убрать сектора LT0001…LT3155, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LT0001' and t.id <= 'LT3155' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

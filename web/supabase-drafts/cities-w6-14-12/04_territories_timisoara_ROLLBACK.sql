-- Откат 04_territories_timisoara.sql: убрать сектора ZS0001…ZS0997, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZS0001' and t.id <= 'ZS0997' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

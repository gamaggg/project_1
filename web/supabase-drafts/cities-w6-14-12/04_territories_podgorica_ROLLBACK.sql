-- Откат 04_territories_podgorica.sql: убрать сектора JY0001…JY0661, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JY0001' and t.id <= 'JY0661' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

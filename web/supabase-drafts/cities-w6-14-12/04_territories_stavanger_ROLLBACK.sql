-- Откат 04_territories_stavanger.sql: убрать сектора ZC0001…ZC6934, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZC0001' and t.id <= 'ZC6934' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

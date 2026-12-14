-- Откат 04_territories_lisbon.sql: убрать сектора ZN0001…ZN1358, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZN0001' and t.id <= 'ZN1358' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

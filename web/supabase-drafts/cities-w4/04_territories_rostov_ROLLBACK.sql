-- Откат 04_territories_rostov.sql: убрать сектора CD0001…CD2395, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CD0001' and t.id <= 'CD2395' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_vienna.sql: убрать сектора HM0001…HM1359, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HM0001' and t.id <= 'HM1359' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

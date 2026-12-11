-- Откат 04_territories_budva.sql: убрать сектора ZM0001…ZM0412, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZM0001' and t.id <= 'ZM0412' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

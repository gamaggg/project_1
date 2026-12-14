-- Откат 04_territories_porto.sql: убрать сектора ZO0001…ZO1166, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZO0001' and t.id <= 'ZO1166' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

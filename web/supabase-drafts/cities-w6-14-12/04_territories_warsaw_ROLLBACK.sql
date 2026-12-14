-- Откат 04_territories_warsaw.sql: убрать сектора ZF0001…ZF2024, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZF0001' and t.id <= 'ZF2024' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

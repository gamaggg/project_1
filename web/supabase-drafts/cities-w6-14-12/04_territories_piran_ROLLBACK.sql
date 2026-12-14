-- Откат 04_territories_piran.sql: убрать сектора ZW0001…ZW0191, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZW0001' and t.id <= 'ZW0191' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

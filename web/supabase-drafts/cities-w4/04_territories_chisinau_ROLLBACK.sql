-- Откат 04_territories_chisinau.sql: убрать сектора WC0001…WC1162, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WC0001' and t.id <= 'WC1162' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

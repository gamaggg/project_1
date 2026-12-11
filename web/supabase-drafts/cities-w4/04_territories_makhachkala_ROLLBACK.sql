-- Откат 04_territories_makhachkala.sql: убрать сектора CM0001…CM0922, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CM0001' and t.id <= 'CM0922' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

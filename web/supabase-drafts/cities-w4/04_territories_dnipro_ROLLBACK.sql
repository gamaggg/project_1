-- Откат 04_territories_dnipro.sql: убрать сектора WD0001…WD2400, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WD0001' and t.id <= 'WD2400' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

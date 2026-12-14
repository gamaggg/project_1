-- Откат 04_territories_innsbruck.sql: убрать сектора HQ0001…HQ0835, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HQ0001' and t.id <= 'HQ0835' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

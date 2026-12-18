-- Откат 04_territories_marsaalam.sql: убрать сектора DOD001…DOD170, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOD001' and t.id <= 'DOD170' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

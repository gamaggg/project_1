-- Откат 04_territories_nassau.sql: убрать сектора DOY001…DOY375, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOY001' and t.id <= 'DOY375' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

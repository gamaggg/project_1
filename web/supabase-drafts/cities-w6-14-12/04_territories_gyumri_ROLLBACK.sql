-- Откат 04_territories_gyumri.sql: убрать сектора DA0001…DA0865, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DA0001' and t.id <= 'DA0865' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

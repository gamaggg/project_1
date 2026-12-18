-- Откат 04_territories_belizecity.sql: убрать сектора DXAR0001…DXAR1439, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAR0001' and t.id <= 'DXAR1439' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

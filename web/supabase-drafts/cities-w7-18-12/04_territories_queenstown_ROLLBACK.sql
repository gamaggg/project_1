-- Откат 04_territories_queenstown.sql: убрать сектора DXDY0001…DXDY1177, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXDY0001' and t.id <= 'DXDY1177' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

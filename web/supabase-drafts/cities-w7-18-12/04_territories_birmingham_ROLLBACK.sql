-- Откат 04_territories_birmingham.sql: убрать сектора DXBH0001…DXBH2023, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBH0001' and t.id <= 'DXBH2023' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

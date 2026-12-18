-- Откат 04_territories_busan.sql: убрать сектора DXIK0001…DXIK1432, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXIK0001' and t.id <= 'DXIK1432' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

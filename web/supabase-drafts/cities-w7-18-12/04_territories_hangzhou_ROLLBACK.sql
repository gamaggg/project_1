-- Откат 04_territories_hangzhou.sql: убрать сектора DXHY0001…DXHY3934, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHY0001' and t.id <= 'DXHY3934' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_montevideo.sql: убрать сектора DXFW0001…DXFW1247, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFW0001' and t.id <= 'DXFW1247' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_quebec.sql: убрать сектора DXCV0001…DXCV3414, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCV0001' and t.id <= 'DXCV3414' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

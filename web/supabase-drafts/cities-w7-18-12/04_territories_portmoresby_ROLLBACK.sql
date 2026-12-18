-- Откат 04_territories_portmoresby.sql: убрать сектора DXEI0001…DXEI1127, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEI0001' and t.id <= 'DXEI1127' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

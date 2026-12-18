-- Откат 04_territories_trincomalee.sql: убрать сектора DXGP0001…DXGP1406, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXGP0001' and t.id <= 'DXGP1406' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

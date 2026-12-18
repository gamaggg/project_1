-- Откат 04_territories_katowice.sql: убрать сектора DXIN0001…DXIN1682, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXIN0001' and t.id <= 'DXIN1682' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_qingdao.sql: убрать сектора DXIB0001…DXIB1470, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXIB0001' and t.id <= 'DXIB1470' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

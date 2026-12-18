-- Откат 04_territories_colombo.sql: убрать сектора DXGN0001…DXGN1004, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXGN0001' and t.id <= 'DXGN1004' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

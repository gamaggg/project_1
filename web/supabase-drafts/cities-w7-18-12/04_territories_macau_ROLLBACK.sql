-- Откат 04_territories_macau.sql: убрать сектора DXHX0001…DXHX1872, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHX0001' and t.id <= 'DXHX1872' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

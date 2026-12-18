-- Откат 04_territories_stanley.sql: убрать сектора DXHG0001…DXHG1246, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHG0001' and t.id <= 'DXHG1246' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

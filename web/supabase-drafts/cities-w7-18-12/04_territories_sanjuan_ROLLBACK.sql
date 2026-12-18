-- Откат 04_territories_sanjuan.sql: убрать сектора DXEN0001…DXEN1766, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEN0001' and t.id <= 'DXEN1766' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

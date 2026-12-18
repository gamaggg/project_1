-- Откат 04_territories_fozdoiguacu.sql: убрать сектора DXBB0001…DXBB1718, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBB0001' and t.id <= 'DXBB1718' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

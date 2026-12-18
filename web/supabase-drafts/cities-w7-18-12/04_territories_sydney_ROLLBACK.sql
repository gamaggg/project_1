-- Откат 04_territories_sydney.sql: убрать сектора DXAA0001…DXAA1927, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAA0001' and t.id <= 'DXAA1927' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

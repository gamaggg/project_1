-- Откат 04_territories_charleston.sql: убрать сектора DXFQ0001…DXFQ3246, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFQ0001' and t.id <= 'DXFQ3246' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

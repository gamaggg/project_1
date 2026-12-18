-- Откат 04_territories_halifax.sql: убрать сектора DXCT0001…DXCT3268, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCT0001' and t.id <= 'DXCT3268' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

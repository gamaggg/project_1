-- Откат 04_territories_guayaquil.sql: убрать сектора DXGQ0001…DXGQ3151, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXGQ0001' and t.id <= 'DXGQ3151' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

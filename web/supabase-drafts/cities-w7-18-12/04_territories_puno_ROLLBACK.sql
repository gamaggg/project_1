-- Откат 04_territories_puno.sql: убрать сектора DXEM0001…DXEM0965, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEM0001' and t.id <= 'DXEM0965' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

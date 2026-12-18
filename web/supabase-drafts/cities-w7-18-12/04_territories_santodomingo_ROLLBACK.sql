-- Откат 04_territories_santodomingo.sql: убрать сектора DXBW0001…DXBW0965, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBW0001' and t.id <= 'DXBW0965' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

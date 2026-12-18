-- Откат 04_territories_brasilia.sql: убрать сектора DXBD0001…DXBD0969, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBD0001' and t.id <= 'DXBD0969' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

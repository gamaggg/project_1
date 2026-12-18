-- Откат 04_territories_reykjavik.sql: убрать сектора DXCJ0001…DXCJ2240, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCJ0001' and t.id <= 'DXCJ2240' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_elnido.sql: убрать сектора DXGB0001…DXGB1319, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXGB0001' and t.id <= 'DXGB1319' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

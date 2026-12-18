-- Откат 04_territories_guatemala.sql: убрать сектора DXBT0001…DXBT0973, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBT0001' and t.id <= 'DXBT0973' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

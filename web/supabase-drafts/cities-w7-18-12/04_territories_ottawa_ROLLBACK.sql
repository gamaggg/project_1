-- Откат 04_territories_ottawa.sql: убрать сектора DXCU0001…DXCU2330, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCU0001' and t.id <= 'DXCU2330' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

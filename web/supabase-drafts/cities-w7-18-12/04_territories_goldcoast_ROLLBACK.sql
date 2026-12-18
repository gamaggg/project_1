-- Откат 04_territories_goldcoast.sql: убрать сектора DXAD0001…DXAD1984, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAD0001' and t.id <= 'DXAD1984' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_bariloche.sql: убрать сектора DXAL0001…DXAL1549, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAL0001' and t.id <= 'DXAL1549' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_orel.sql: убрать сектора LY0001…LY1448, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LY0001' and t.id <= 'LY1448' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

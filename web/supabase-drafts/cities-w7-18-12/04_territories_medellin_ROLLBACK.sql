-- Откат 04_territories_medellin.sql: убрать сектора DXDC0001…DXDC1454, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXDC0001' and t.id <= 'DXDC1454' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

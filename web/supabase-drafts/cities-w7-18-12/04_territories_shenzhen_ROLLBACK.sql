-- Откат 04_territories_shenzhen.sql: убрать сектора DXHV0001…DXHV2405, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHV0001' and t.id <= 'DXHV2405' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

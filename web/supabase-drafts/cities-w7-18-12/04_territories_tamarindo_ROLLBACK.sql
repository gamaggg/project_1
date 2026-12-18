-- Откат 04_territories_tamarindo.sql: убрать сектора DXDE0001…DXDE1079, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXDE0001' and t.id <= 'DXDE1079' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

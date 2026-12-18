-- Откат 04_territories_portauprince.sql: убрать сектора DXBS0001…DXBS2165, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBS0001' and t.id <= 'DXBS2165' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_puertomontt.sql: убрать сектора DXGL0001…DXGL1633, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXGL0001' and t.id <= 'DXGL1633' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

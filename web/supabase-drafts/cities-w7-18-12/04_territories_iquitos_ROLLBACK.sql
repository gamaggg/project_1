-- Откат 04_territories_iquitos.sql: убрать сектора DXEL0001…DXEL1761, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEL0001' and t.id <= 'DXEL1761' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

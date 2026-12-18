-- Откат 04_territories_cardiff.sql: убрать сектора DXBM0001…DXBM2077, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBM0001' and t.id <= 'DXBM2077' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

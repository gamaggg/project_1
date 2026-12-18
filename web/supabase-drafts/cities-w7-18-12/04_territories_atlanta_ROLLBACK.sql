-- Откат 04_territories_atlanta.sql: убрать сектора DXFO0001…DXFO1324, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFO0001' and t.id <= 'DXFO1324' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

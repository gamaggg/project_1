-- Откат 04_territories_manchester.sql: убрать сектора DXBF0001…DXBF1998, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBF0001' and t.id <= 'DXBF1998' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

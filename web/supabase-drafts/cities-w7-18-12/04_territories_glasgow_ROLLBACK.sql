-- Откат 04_territories_glasgow.sql: убрать сектора DXBJ0001…DXBJ2718, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBJ0001' and t.id <= 'DXBJ2718' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

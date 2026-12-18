-- Откат 04_territories_newyork.sql: убрать сектора DXES0001…DXES4393, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXES0001' and t.id <= 'DXES4393' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

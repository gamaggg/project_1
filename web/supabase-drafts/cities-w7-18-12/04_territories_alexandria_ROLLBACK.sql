-- Откат 04_territories_alexandria.sql: убрать сектора DXHN0001…DXHN0961, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHN0001' and t.id <= 'DXHN0961' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

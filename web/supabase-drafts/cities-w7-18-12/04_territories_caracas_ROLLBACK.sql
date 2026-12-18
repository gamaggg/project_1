-- Откат 04_territories_caracas.sql: убрать сектора DXBQ0001…DXBQ0970, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBQ0001' and t.id <= 'DXBQ0970' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

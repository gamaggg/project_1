-- Откат 04_territories_tokyo.sql: убрать сектора DXGX0001…DXGX6270, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXGX0001' and t.id <= 'DXGX6270' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

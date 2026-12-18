-- Откат 04_territories_edmonton.sql: убрать сектора DXCX0001…DXCX1585, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCX0001' and t.id <= 'DXCX1585' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

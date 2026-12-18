-- Откат 04_territories_winnipeg.sql: убрать сектора DXCW0001…DXCW1345, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCW0001' and t.id <= 'DXCW1345' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

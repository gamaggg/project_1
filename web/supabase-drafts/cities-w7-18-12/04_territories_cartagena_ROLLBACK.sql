-- Откат 04_territories_cartagena.sql: убрать сектора DXDB0001…DXDB2348, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXDB0001' and t.id <= 'DXDB2348' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_darwin.sql: убрать сектора DXAH0001…DXAH1199, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAH0001' and t.id <= 'DXAH1199' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

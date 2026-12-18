-- Откат 04_territories_washington.sql: убрать сектора DXFN0001…DXFN1634, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXFN0001' and t.id <= 'DXFN1634' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

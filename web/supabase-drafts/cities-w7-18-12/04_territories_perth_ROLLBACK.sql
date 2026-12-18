-- Откат 04_territories_perth.sql: убрать сектора DXAE0001…DXAE1027, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAE0001' and t.id <= 'DXAE1027' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

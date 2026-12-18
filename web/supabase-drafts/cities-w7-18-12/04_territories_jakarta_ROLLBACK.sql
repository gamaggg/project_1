-- Откат 04_territories_jakarta.sql: убрать сектора DXCC0001…DXCC2297, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCC0001' and t.id <= 'DXCC2297' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

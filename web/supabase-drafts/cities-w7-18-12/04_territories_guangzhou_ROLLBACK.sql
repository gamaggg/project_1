-- Откат 04_territories_guangzhou.sql: убрать сектора DXHW0001…DXHW4790, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHW0001' and t.id <= 'DXHW4790' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

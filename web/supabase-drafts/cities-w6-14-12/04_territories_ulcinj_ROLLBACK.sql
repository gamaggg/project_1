-- Откат 04_territories_ulcinj.sql: убрать сектора DN0001…DN0204, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DN0001' and t.id <= 'DN0204' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

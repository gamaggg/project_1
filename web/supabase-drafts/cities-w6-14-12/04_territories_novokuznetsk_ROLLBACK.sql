-- Откат 04_territories_novokuznetsk.sql: убрать сектора IM0001…IM2518, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IM0001' and t.id <= 'IM2518' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

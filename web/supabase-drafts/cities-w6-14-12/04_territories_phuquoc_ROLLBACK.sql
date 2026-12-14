-- Откат 04_territories_phuquoc.sql: убрать сектора FO0001…FO0450, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FO0001' and t.id <= 'FO0450' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

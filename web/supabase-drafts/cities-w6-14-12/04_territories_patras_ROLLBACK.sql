-- Откат 04_territories_patras.sql: убрать сектора WF0001…WF1465, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WF0001' and t.id <= 'WF1465' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

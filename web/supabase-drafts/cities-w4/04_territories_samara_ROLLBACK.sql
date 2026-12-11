-- Откат 04_territories_samara.sql: убрать сектора CY0001…CY4708, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CY0001' and t.id <= 'CY4708' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

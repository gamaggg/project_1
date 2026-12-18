-- Откат 04_territories_havana.sql: убрать сектора DSH001…DSH746, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSH001' and t.id <= 'DSH746' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

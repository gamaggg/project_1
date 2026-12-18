-- Откат 04_territories_johannesburg.sql: убрать сектора DSL001…DSL820, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSL001' and t.id <= 'DSL820' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

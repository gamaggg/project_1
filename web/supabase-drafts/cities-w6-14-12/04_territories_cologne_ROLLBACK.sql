-- Откат 04_territories_cologne.sql: убрать сектора FQ0001…FQ1519, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FQ0001' and t.id <= 'FQ1519' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

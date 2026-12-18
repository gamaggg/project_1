-- Откат 04_territories_naha.sql: убрать сектора DSX001…DSX907, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSX001' and t.id <= 'DSX907' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

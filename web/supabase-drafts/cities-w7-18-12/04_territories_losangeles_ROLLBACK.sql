-- Откат 04_territories_losangeles.sql: убрать сектора DSY001…DSY935, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSY001' and t.id <= 'DSY935' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

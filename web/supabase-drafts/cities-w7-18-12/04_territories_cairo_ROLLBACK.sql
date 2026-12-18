-- Откат 04_territories_cairo.sql: убрать сектора DSK001…DSK806, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSK001' and t.id <= 'DSK806' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

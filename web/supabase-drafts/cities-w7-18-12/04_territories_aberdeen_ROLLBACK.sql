-- Откат 04_territories_aberdeen.sql: убрать сектора DST001…DST866, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DST001' and t.id <= 'DST866' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

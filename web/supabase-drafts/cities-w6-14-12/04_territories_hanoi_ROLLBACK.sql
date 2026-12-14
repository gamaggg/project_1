-- Откат 04_territories_hanoi.sql: убрать сектора FL0001…FL3071, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FL0001' and t.id <= 'FL3071' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

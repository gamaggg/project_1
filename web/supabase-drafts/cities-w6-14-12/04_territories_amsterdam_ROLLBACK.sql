-- Откат 04_territories_amsterdam.sql: убрать сектора XV0001…XV3589, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XV0001' and t.id <= 'XV3589' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

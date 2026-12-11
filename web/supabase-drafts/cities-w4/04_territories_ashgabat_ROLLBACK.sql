-- Откат 04_territories_ashgabat.sql: убрать сектора LA0001…LA0646, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LA0001' and t.id <= 'LA0646' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

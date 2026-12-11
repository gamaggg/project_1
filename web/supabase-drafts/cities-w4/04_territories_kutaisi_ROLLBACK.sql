-- Откат 04_territories_kutaisi.sql: убрать сектора FK0001…FK2019, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FK0001' and t.id <= 'FK2019' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

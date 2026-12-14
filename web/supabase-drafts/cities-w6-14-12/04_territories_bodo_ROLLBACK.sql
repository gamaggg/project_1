-- Откат 04_territories_bodo.sql: убрать сектора ZD0001…ZD2931, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZD0001' and t.id <= 'ZD2931' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

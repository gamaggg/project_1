-- Откат 04_territories_agadir.sql: убрать сектора DOR001…DOR347, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOR001' and t.id <= 'DOR347' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

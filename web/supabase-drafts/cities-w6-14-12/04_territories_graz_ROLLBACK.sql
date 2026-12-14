-- Откат 04_territories_graz.sql: убрать сектора HR0001…HR1158, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HR0001' and t.id <= 'HR1158' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

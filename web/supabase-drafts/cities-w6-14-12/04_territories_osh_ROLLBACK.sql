-- Откат 04_territories_osh.sql: убрать сектора XI0001…XI0811, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XI0001' and t.id <= 'XI0811' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

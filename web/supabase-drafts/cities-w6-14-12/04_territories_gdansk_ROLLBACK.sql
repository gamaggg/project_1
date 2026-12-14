-- Откат 04_territories_gdansk.sql: убрать сектора ZH0001…ZH2327, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZH0001' and t.id <= 'ZH2327' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

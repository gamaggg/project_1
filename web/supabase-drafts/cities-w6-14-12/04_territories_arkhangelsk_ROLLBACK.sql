-- Откат 04_territories_arkhangelsk.sql: убрать сектора IG0001…IG4850, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IG0001' and t.id <= 'IG4850' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

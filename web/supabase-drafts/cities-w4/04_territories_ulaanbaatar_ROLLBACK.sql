-- Откат 04_territories_ulaanbaatar.sql: убрать сектора HU0001…HU0728, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HU0001' and t.id <= 'HU0728' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

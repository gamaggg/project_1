-- Откат 04_territories_penza.sql: убрать сектора HE0001…HE1734, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HE0001' and t.id <= 'HE1734' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

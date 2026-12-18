-- Откат 04_territories_essaouira.sql: убрать сектора DOI001…DOI251, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOI001' and t.id <= 'DOI251' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_shymkent.sql: убрать сектора JS0001…JS1363, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JS0001' and t.id <= 'JS1363' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

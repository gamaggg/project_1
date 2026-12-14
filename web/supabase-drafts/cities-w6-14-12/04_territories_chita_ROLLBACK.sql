-- Откат 04_territories_chita.sql: убрать сектора II0001…II1489, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'II0001' and t.id <= 'II1489' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

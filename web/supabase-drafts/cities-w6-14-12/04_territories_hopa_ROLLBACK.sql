-- Откат 04_territories_hopa.sql: убрать сектора LO0001…LO0453, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LO0001' and t.id <= 'LO0453' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

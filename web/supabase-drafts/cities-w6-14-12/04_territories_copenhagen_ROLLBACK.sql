-- Откат 04_territories_copenhagen.sql: убрать сектора WI0001…WI0882, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WI0001' and t.id <= 'WI0882' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

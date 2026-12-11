-- Откат 04_territories_bishkek.sql: убрать сектора LB0001…LB1502, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LB0001' and t.id <= 'LB1502' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

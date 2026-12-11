-- Откат 04_territories_brest.sql: убрать сектора WB0001…WB1190, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WB0001' and t.id <= 'WB1190' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

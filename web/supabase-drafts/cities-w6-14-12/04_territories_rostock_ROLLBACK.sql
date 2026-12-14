-- Откат 04_territories_rostock.sql: убрать сектора FX0001…FX1045, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FX0001' and t.id <= 'FX1045' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

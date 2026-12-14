-- Откат 04_territories_kostroma.sql: убрать сектора IY0001…IY2459, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IY0001' and t.id <= 'IY2459' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

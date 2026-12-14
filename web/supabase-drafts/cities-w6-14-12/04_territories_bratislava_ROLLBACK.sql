-- Откат 04_territories_bratislava.sql: убрать сектора ZU0001…ZU1583, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZU0001' and t.id <= 'ZU1583' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_bari.sql: убрать сектора XC0001…XC0222, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XC0001' and t.id <= 'XC0222' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

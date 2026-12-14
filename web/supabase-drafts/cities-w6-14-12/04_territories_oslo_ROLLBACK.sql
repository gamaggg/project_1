-- Откат 04_territories_oslo.sql: убрать сектора XX0001…XX4893, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XX0001' and t.id <= 'XX4893' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

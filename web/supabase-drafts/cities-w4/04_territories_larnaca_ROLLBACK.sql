-- Откат 04_territories_larnaca.sql: убрать сектора ZL0001…ZL0134, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZL0001' and t.id <= 'ZL0134' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

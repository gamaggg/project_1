-- Откат 04_territories_antalya.sql: убрать сектора ZA0001…ZA0656, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZA0001' and t.id <= 'ZA0656' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

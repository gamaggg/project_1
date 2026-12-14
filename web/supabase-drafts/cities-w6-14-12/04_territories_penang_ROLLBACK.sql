-- Откат 04_territories_penang.sql: убрать сектора XS0001…XS3186, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XS0001' and t.id <= 'XS3186' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

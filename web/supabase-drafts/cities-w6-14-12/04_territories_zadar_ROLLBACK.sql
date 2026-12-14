-- Откат 04_territories_zadar.sql: убрать сектора JR0001…JR2661, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JR0001' and t.id <= 'JR2661' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

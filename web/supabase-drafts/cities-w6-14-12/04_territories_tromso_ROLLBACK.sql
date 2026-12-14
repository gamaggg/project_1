-- Откат 04_territories_tromso.sql: убрать сектора ZE0001…ZE3293, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZE0001' and t.id <= 'ZE3293' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

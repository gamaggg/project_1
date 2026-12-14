-- Откат 04_territories_khmansiysk.sql: убрать сектора IP0001…IP5191, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IP0001' and t.id <= 'IP5191' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

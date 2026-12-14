-- Откат 04_territories_mogilev.sql: убрать сектора FA0001…FA1606, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FA0001' and t.id <= 'FA1606' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

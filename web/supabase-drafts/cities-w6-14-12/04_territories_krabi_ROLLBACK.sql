-- Откат 04_territories_krabi.sql: убрать сектора CF0001…CF1160, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CF0001' and t.id <= 'CF1160' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

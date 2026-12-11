-- Откат 04_territories_samarkand.sql: убрать сектора LS0001…LS0901, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LS0001' and t.id <= 'LS0901' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

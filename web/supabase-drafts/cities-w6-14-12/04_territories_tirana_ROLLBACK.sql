-- Откат 04_territories_tirana.sql: убрать сектора HV0001…HV1354, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HV0001' and t.id <= 'HV1354' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

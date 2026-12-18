-- Откат 04_territories_toronto.sql: убрать сектора DXCP0001…DXCP1441, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCP0001' and t.id <= 'DXCP1441' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_buenosaires.sql: убрать сектора DXAJ0001…DXAJ1437, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAJ0001' and t.id <= 'DXAJ1437' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

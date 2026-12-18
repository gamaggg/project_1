-- Откат 04_territories_dalian.sql: убрать сектора DXID0001…DXID1122, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXID0001' and t.id <= 'DXID1122' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

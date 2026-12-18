-- Откат 04_territories_sansebastian.sql: убрать сектора DXCM0001…DXCM1157, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXCM0001' and t.id <= 'DXCM1157' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

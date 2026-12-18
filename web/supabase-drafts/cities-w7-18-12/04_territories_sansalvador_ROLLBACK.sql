-- Откат 04_territories_sansalvador.sql: убрать сектора DXEO0001…DXEO2956, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEO0001' and t.id <= 'DXEO2956' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

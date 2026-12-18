-- Откат 04_territories_seoul.sql: убрать сектора DXIL0001…DXIL2959, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXIL0001' and t.id <= 'DXIL2959' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_adelaide.sql: убрать сектора DXAF0001…DXAF1022, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAF0001' and t.id <= 'DXAF1022' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

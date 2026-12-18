-- Откат 04_territories_manaus.sql: убрать сектора DXAV0001…DXAV2792, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAV0001' and t.id <= 'DXAV2792' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

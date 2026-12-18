-- Откат 04_territories_recife.sql: убрать сектора DXAY0001…DXAY2559, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAY0001' and t.id <= 'DXAY2559' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

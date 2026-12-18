-- Откат 04_territories_osaka.sql: убрать сектора DXGY0001…DXGY5805, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXGY0001' and t.id <= 'DXGY5805' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_loscabos.sql: убрать сектора DOE001…DOE207, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOE001' and t.id <= 'DOE207' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

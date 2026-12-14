-- Откат 04_territories_vitebsk.sql: убрать сектора FB0001…FB2317, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'FB0001' and t.id <= 'FB2317' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_dubai.sql: убрать сектора DXEB0001…DXEB0994, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXEB0001' and t.id <= 'DXEB0994' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

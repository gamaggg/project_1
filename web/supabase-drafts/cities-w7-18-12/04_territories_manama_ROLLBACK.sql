-- Откат 04_territories_manama.sql: убрать сектора DSI001…DSI774, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSI001' and t.id <= 'DSI774' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

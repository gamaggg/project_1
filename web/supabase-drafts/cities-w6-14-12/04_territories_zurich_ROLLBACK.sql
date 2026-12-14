-- Откат 04_territories_zurich.sql: убрать сектора LH0001…LH1911, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LH0001' and t.id <= 'LH1911' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

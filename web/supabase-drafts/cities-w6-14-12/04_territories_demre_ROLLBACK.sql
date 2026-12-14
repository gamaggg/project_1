-- Откат 04_territories_demre.sql: убрать сектора LV0001…LV0205, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LV0001' and t.id <= 'LV0205' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

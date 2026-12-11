-- Откат 04_territories_klaipeda.sql: убрать сектора XK0001…XK1228, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XK0001' and t.id <= 'XK1228' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

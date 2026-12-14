-- Откат 04_territories_kaunas.sql: убрать сектора XO0001…XO1445, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XO0001' and t.id <= 'XO1445' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

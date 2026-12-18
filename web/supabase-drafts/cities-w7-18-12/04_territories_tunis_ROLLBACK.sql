-- Откат 04_territories_tunis.sql: убрать сектора DSV001…DSV881, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSV001' and t.id <= 'DSV881' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

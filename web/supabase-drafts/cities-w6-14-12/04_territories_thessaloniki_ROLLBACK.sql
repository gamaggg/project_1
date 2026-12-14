-- Откат 04_territories_thessaloniki.sql: убрать сектора WA0001…WA0735, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WA0001' and t.id <= 'WA0735' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

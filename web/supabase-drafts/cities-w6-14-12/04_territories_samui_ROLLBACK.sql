-- Откат 04_territories_samui.sql: убрать сектора CB0001…CB0526, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CB0001' and t.id <= 'CB0526' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

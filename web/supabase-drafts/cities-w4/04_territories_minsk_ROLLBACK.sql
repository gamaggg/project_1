-- Откат 04_territories_minsk.sql: убрать сектора WM0001…WM2830, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'WM0001' and t.id <= 'WM2830' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

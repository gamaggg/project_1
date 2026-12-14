-- Откат 04_territories_lipetsk.sql: убрать сектора HC0001…HC1572, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HC0001' and t.id <= 'HC1572' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

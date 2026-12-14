-- Откат 04_territories_fethiye.sql: убрать сектора CP0001…CP1197, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CP0001' and t.id <= 'CP1197' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

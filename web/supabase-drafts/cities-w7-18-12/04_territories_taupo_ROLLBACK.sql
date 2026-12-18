-- Откат 04_territories_taupo.sql: убрать сектора DSN001…DSN828, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSN001' and t.id <= 'DSN828' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

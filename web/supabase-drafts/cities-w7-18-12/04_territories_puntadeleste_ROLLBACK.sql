-- Откат 04_territories_puntadeleste.sql: убрать сектора DSD001…DSD719, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSD001' and t.id <= 'DSD719' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

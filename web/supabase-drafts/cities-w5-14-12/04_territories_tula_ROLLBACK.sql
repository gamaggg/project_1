-- Откат 04_territories_tula.sql: убрать сектора DL0001…DL2707, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DL0001' and t.id <= 'DL2707' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

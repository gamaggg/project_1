-- Откат 04_territories_tyumen.sql: убрать сектора DT0001…DT3089, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DT0001' and t.id <= 'DT3089' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

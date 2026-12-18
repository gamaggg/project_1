-- Откат 04_territories_santiago.sql: убрать сектора DSQ001…DSQ847, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSQ001' and t.id <= 'DSQ847' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

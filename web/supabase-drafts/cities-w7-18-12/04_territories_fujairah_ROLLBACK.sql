-- Откат 04_territories_fujairah.sql: убрать сектора DOH001…DOH223, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOH001' and t.id <= 'DOH223' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

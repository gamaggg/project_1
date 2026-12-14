-- Откат 04_territories_mersin.sql: убрать сектора CX0001…CX0539, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CX0001' and t.id <= 'CX0539' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

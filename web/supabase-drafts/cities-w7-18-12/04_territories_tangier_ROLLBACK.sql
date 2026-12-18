-- Откат 04_territories_tangier.sql: убрать сектора DSA001…DSA692, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSA001' and t.id <= 'DSA692' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

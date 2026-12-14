-- Откат 04_territories_bergen.sql: убрать сектора DH0001…DH7155, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DH0001' and t.id <= 'DH7155' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

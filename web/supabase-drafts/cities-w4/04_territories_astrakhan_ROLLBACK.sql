-- Откат 04_territories_astrakhan.sql: убрать сектора CA0001…CA4247, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CA0001' and t.id <= 'CA4247' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_pattaya.sql: убрать сектора ZY0001…ZY0680, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ZY0001' and t.id <= 'ZY0680' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

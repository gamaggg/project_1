-- Откат 04_territories_laspalmas.sql: убрать сектора DOU001…DOU357, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOU001' and t.id <= 'DOU357' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

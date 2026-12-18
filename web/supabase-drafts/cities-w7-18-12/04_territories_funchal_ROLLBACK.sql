-- Откат 04_territories_funchal.sql: убрать сектора DOQ001…DOQ326, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOQ001' and t.id <= 'DOQ326' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

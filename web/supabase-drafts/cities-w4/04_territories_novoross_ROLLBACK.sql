-- Откат 04_territories_novoross.sql: убрать сектора CN0001…CN1057, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CN0001' and t.id <= 'CN1057' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

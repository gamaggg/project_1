-- Откат 04_territories_phuket.sql: убрать сектора CE0001…CE0786, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'CE0001' and t.id <= 'CE0786' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

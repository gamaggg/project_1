-- Откат 04_territories_phanthiet.sql: убрать сектора DSF001…DSF730, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSF001' and t.id <= 'DSF730' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

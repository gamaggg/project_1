-- Откат 04_territories_dushanbe.sql: убрать сектора LD0001…LD1043, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'LD0001' and t.id <= 'LD1043' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

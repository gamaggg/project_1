-- Откат 04_territories_kyrenia.sql: убрать сектора DOG001…DOG222, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DOG001' and t.id <= 'DOG222' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

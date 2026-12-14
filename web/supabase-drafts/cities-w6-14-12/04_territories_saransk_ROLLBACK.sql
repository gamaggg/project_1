-- Откат 04_territories_saransk.sql: убрать сектора HF0001…HF1958, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'HF0001' and t.id <= 'HF1958' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

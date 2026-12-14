-- Откат 04_territories_khabarovsk.sql: убрать сектора ID0001…ID3458, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'ID0001' and t.id <= 'ID3458' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

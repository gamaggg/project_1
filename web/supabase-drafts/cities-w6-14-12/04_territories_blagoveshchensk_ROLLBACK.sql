-- Откат 04_territories_blagoveshchensk.sql: убрать сектора IH0001…IH1576, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IH0001' and t.id <= 'IH1576' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

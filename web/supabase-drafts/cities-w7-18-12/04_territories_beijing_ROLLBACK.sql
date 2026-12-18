-- Откат 04_territories_beijing.sql: убрать сектора DXIC0001…DXIC3378, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXIC0001' and t.id <= 'DXIC3378' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

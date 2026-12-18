-- Откат 04_territories_dili.sql: убрать сектора DXBR0001…DXBR1324, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXBR0001' and t.id <= 'DXBR1324' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_marseille.sql: убрать сектора DXGD0001…DXGD1584, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXGD0001' and t.id <= 'DXGD1584' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_kyoto.sql: убрать сектора DXHE0001…DXHE6800, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXHE0001' and t.id <= 'DXHE6800' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

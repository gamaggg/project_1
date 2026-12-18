-- Откат 04_territories_florianopolis.sql: убрать сектора DXAW0001…DXAW2416, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAW0001' and t.id <= 'DXAW2416' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

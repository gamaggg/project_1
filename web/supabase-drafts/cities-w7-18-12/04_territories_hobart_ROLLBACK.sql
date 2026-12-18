-- Откат 04_territories_hobart.sql: убрать сектора DXAI0001…DXAI1574, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAI0001' and t.id <= 'DXAI1574' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

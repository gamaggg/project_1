-- Откат 04_territories_saopaulo.sql: убрать сектора DXAU0001…DXAU2745, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXAU0001' and t.id <= 'DXAU2745' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

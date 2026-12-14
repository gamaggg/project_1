-- Откат 04_territories_kirov.sql: убрать сектора IT0001…IT3533, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'IT0001' and t.id <= 'IT3533' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

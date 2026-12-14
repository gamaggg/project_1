-- Откат 04_territories_sihanoukville.sql: убрать сектора XH0001…XH0708, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XH0001' and t.id <= 'XH0708' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

-- Откат 04_territories_dubrovnik.sql: убрать сектора JO0001…JO0850, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'JO0001' and t.id <= 'JO0850' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

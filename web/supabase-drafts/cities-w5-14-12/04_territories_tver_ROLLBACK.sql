-- Откат 04_territories_tver.sql: убрать сектора DV0001…DV2025, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DV0001' and t.id <= 'DV2025' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

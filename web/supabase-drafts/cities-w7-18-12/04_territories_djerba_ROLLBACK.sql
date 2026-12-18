-- Откат 04_territories_djerba.sql: убрать сектора DSB001…DSB692, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSB001' and t.id <= 'DSB692' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

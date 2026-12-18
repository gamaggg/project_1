-- Откат 04_territories_bali.sql: убрать сектора DSP001…DSP836, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DSP001' and t.id <= 'DSP836' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

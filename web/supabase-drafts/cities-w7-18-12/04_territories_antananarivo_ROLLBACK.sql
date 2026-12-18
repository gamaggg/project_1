-- Откат 04_territories_antananarivo.sql: убрать сектора DXDH0001…DXDH1133, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'DXDH0001' and t.id <= 'DXDH1133' and length(t.id) = 8 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

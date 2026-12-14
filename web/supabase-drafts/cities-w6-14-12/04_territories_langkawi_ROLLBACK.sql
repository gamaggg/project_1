-- Откат 04_territories_langkawi.sql: убрать сектора XU0001…XU0808, пока на них нет уловов и владельцев.
delete from public.territories t where t.id >= 'XU0001' and t.id <= 'XU0808' and length(t.id) = 6 and t.owner_id is null
  and not exists (select 1 from public.catches c where c.territory_id = t.id);

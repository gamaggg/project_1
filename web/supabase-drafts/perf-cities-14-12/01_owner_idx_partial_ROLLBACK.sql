create index territories_owner_id_full_idx on public.territories (owner_id);
drop index public.territories_owner_id_idx;
alter index public.territories_owner_id_full_idx rename to territories_owner_id_idx;
analyze public.territories;

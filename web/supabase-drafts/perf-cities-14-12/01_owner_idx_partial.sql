-- 14.12.2026 · Before the 5–6 city waves (148 286 → ~482 000 sectors).
-- territories_owner_id_idx covered every sector, owners or not (235 owned of 148 286). For the map of a city
-- (territories_with_stats, id range of the city) the planner sometimes walked this whole index to merge-join
-- clan_members by owner: every sector of every city, in owner order. Today 83 ms from memory; with 482 000 rows
-- and a cold cache the load test took 12 s for Moscow's map. Covering only owned sectors leaves the planner the
-- city's key range (territories_pkey) and keeps owner lookups (owner_id = …) on this index.
-- New index first, then the old one goes: no moment without an owner index. Locks territories for writes ~1 s.
create index territories_owner_id_nn_idx on public.territories (owner_id) where owner_id is not null;
drop index public.territories_owner_id_idx;
alter index public.territories_owner_id_nn_idx rename to territories_owner_id_idx;
analyze public.territories;

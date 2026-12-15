-- Откат 01: вернуть углы из копии и индекс по типу. Копия должна ещё существовать.
set local lock_timeout = '3s';

create index if not exists territories_kind_idx on public.territories using btree (kind);

alter table public.territories disable trigger rt_update;
update public.territories t set corners = b.corners
  from public._corners_backup_2026_12_15 b
  where b.id = t.id and t.corners is null;
alter table public.territories enable trigger rt_update;
-- Копию после отката можно удалить: drop table public._corners_backup_2026_12_15;

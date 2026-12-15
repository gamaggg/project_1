-- Пробный прогон 01 на одной Москве (M, 9 579 секторов с углами), в откатываемой транзакции: время, то же ли
-- отдаёт представление карты, выключение и включение рассылки, удаление индекса. Всё откатывается исключением.
do $dry$
declare
  t0 timestamptz; t_backup interval; t_update interval; t_idx interval;
  n_backup int; n_upd int; touched_before int; touched_after int; rows_before int; rows_after int; nonnull_after int;
  trig_enabled text; idx_left int;
begin
  set local lock_timeout = '3s';
  select count(*), count(*) filter (where touched) into rows_before, touched_before
    from public.territories_with_stats where substring(id, '^[A-Z]+') = 'M';

  t0 := clock_timestamp();
  create table public._corners_backup_2026_12_15 (id text primary key, corners jsonb not null);
  alter table public._corners_backup_2026_12_15 enable row level security;
  revoke all on public._corners_backup_2026_12_15 from anon, authenticated;
  insert into public._corners_backup_2026_12_15 (id, corners)
    select id, corners from public.territories where corners is not null and substring(id, '^[A-Z]+') = 'M';
  get diagnostics n_backup = row_count;
  t_backup := clock_timestamp() - t0;

  t0 := clock_timestamp();
  alter table public.territories disable trigger rt_update;
  update public.territories set corners = null where corners is not null and substring(id, '^[A-Z]+') = 'M';
  get diagnostics n_upd = row_count;
  alter table public.territories enable trigger rt_update;
  t_update := clock_timestamp() - t0;

  t0 := clock_timestamp();
  drop index if exists public.territories_kind_idx;
  t_idx := clock_timestamp() - t0;

  select count(*), count(*) filter (where touched), count(*) filter (where corners is not null) into rows_after, touched_after, nonnull_after
    from public.territories_with_stats where substring(id, '^[A-Z]+') = 'M';
  select tgenabled into trig_enabled from pg_trigger where tgrelid = 'public.territories'::regclass and tgname = 'rt_update';
  select count(*) into idx_left from pg_indexes where indexname = 'territories_kind_idx';

  raise exception 'DRYRUN backup=% (% ) update=% (%) drop_idx=% | view rows %→% touched %→% corners_left=% | rt_update=% kind_idx_left=%',
    n_backup, t_backup, n_upd, t_update, t_idx, rows_before, rows_after, touched_before, touched_after, nonnull_after, trig_enabled, idx_left;
end
$dry$;

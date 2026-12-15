-- Откат 01. Удалённую таблицу _cron_backup_2026_12_11 не вернуть (после неё откат cities-prep-11-12/02 —
-- только вручную, по списку задач в журнале); правило доступа возвращается как было.
set local lock_timeout = '3s';
alter policy partner_points_super_admin_read on public.partner_points
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_super_admin));

-- 15.12.2026 · Мелкая уборка в базе (пункт 6 разбора нагрузки).
-- 1. _cron_backup_2026_12_11 (144 старые задачи по городам, копия для отката cities-prep-11-12/02): общий
--    планировщик city-cron-tick с 12.12 отработал 963 раза без сбоев, forecast-alert 959 из 963 (4 сбоя —
--    падение базы 13–14.12). Копия больше не нужна; в ней лежали команды задач с ключом доступа.
-- 2. partner_points_super_admin_read: auth.uid() считался для каждой строки; (select auth.uid()) — один раз
--    на запрос (совет Supabase auth_rls_initplan). Кто что видит — не меняется.
set local lock_timeout = '3s';

drop table if exists public._cron_backup_2026_12_11;

alter policy partner_points_super_admin_read on public.partner_points
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_super_admin));

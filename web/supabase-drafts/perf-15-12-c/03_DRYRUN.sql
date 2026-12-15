-- Пробный прогон 01 (откатывается исключением): кто видит точки партнёров до и после.
do $dry$
declare adm uuid; usr uuid; n_admin_before int; n_user_before int; n_admin_after int; n_user_after int; q text; total int;
begin
  select id into adm from profiles where is_super_admin limit 1;
  select id into usr from profiles where not coalesce(is_super_admin,false) limit 1;
  select count(*) into total from partner_points;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role','authenticated')::text, true);
  set local role authenticated; select count(*) into n_admin_before from partner_points; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', usr, 'role','authenticated')::text, true);
  set local role authenticated; select count(*) into n_user_before from partner_points; reset role;
  drop table public._cron_backup_2026_12_11;
  alter policy partner_points_super_admin_read on public.partner_points
    using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_super_admin));
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role','authenticated')::text, true);
  set local role authenticated; select count(*) into n_admin_after from partner_points; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', usr, 'role','authenticated')::text, true);
  set local role authenticated; select count(*) into n_user_after from partner_points; reset role;
  select qual into q from pg_policies where policyname='partner_points_super_admin_read';
  raise exception 'DRYRUN total=% admin %→% user %→% backup_gone=% qual=%', total, n_admin_before, n_admin_after, n_user_before, n_user_after,
    (select count(*)=0 from pg_class where relname='_cron_backup_2026_12_11'), q;
end $dry$;

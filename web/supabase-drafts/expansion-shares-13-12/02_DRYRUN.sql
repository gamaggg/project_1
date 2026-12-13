-- DRY RUN: всё в одном DO, в конце raise exception => ничего не сохраняется.
do $dry$
declare v_before int; v_after int; v_acl_before text; v_acl_after text;
begin
  v_acl_before := (select proacl::text from pg_proc where oid='public._challenge_progress_new'::regproc);
  v_before := public._challenge_progress_new('a44d3028-7f05-418e-82b8-84da341bd7ed','claims_made','{}','2026-12-06 20:00+00','2026-12-13 20:00+00','B','Asia/Tbilisi');
  execute $m$do $mg$
declare
  v_old text := pg_get_functiondef('public._challenge_progress_new'::regproc);
  v_from text := $f$    select count(distinct territory_id) into v_result from public.activity_log
    where user_id = p_user_id and kind = 'claim' and territory_id like p_city_prefix || '%'
      and created_at >= p_week_start and created_at < p_week_end;$f$;
  v_to text := $t$    select count(distinct x.tid) into v_result from (
      select territory_id as tid from public.activity_log
      where user_id = p_user_id and kind = 'claim' and territory_id like p_city_prefix || '%'
        and created_at >= p_week_start and created_at < p_week_end
      union
      -- Доля в секторе соклановца, полученная на этой неделе (как в «Рейтинге недели»).
      select s.territory_id from public.territory_shares s
      join public.territories t on t.id = s.territory_id and t.is_deleted = false
      where s.user_id = p_user_id and s.territory_id like p_city_prefix || '%'
        and s.joined_at >= p_week_start and s.joined_at < p_week_end
    ) x;$t$;
begin
  if position(v_from in v_old) = 0 then
    raise exception 'claims_made branch not found: function changed, stop';
  end if;
  execute replace(v_old, v_from, v_to);
end
$mg$;
$m$;
  v_after := public._challenge_progress_new('a44d3028-7f05-418e-82b8-84da341bd7ed','claims_made','{}','2026-12-06 20:00+00','2026-12-13 20:00+00','B','Asia/Tbilisi');
  v_acl_after := (select proacl::text from pg_proc where oid='public._challenge_progress_new'::regproc);
  raise exception 'DRYRUN before=% after=% acl_same=%', v_before, v_after, v_acl_before = v_acl_after;
end
$dry$;

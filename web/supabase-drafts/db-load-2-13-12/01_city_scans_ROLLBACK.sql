-- ОТКАТ db-load-2-13-12/01
do $mig$
declare r record; v_def text; v_n int;
begin
  for r in select * from (values
    (0, 'public._sync_achievements_for_user', $o$select count(*) into v_territories_count from (select t.id from public.territories t where t.owner_id = p_user_id and t.is_deleted = false union select s.territory_id from public.territory_shares s join public.territories t on t.id = s.territory_id and t.is_deleted = false where s.user_id = p_user_id) x;$o$, $n$select count(*) into v_territories_count from public.territories t where t.is_deleted = false and (t.owner_id = p_user_id or exists (select 1 from public.territory_shares s where s.territory_id = t.id and s.user_id = p_user_id));$n$, 1),
    (1, 'public.compute_challenge_progress', $o$and is_deleted = false and substring(id, '^[A-Z]+') = p_city_prefix$o$, $n$and is_deleted = false and id like p_city_prefix || '%'$n$, 1),
    (2, 'public.submit_geo_guess', $o$substring(id, '^[A-Z]+') = public._city_prefix(v_city)$o$, $n$id like public._city_prefix(v_city) || '%'$n$, 1),
    (3, 'public._clan_member_left_shares', $o$substring(t.id, '^[A-Z]+') = public._city_prefix(new.city)$o$, $n$t.id like public._city_prefix(new.city) || '%'$n$, 1),
    (4, 'public.compute_challenge_progress', $o$substring(t.id, '^[A-Z]+') = p_city_prefix$o$, $n$t.id like p_city_prefix || '%'$n$, 1),
    (5, 'public.sync_my_challenges', $o$substring(t2.id, '^[A-Z]+') = v_prefix$o$, $n$t2.id like v_prefix || '%'$n$, 1),
    (6, 'public.swap_challenge', $o$where substring(id, '^[A-Z]+') = v_prefix and is_deleted = false$o$, $n$where id like v_prefix || '%' and is_deleted = false$n$, 1),
    (7, 'public.buy_extra_challenge', $o$where substring(id, '^[A-Z]+') = v_prefix and is_deleted = false$o$, $n$where id like v_prefix || '%' and is_deleted = false$n$, 1),
    (8, 'public.admin_set_territory_kind', $o$substring(t.id, '^[A-Z]+') = v_prefix$o$, $n$t.id like v_prefix || '%'$n$, 1),
    (9, 'public.grant_guardian_awards', $o$substring(t.id, '^[A-Z]+') = p_city_prefix$o$, $n$t.id like p_city_prefix || '%'$n$, 1),
    (10, 'public.list_clans', $o$substring(t.id, '^[A-Z]+') = public._city_prefix(c.city)$o$, $n$t.id like (public._city_prefix(c.city)) || '%'$n$, 1),
    (11, 'public.get_clan', $o$substring(t2.id, '^[A-Z]+') = v_prefix$o$, $n$t2.id like v_prefix || '%'$n$, 1),
    (12, 'public.get_clan', $o$substring(t.id, '^[A-Z]+') = v_prefix$o$, $n$t.id like v_prefix || '%'$n$, 1),
    (13, 'public._weekly_sector_counts', $o$substring(t.id, '^[A-Z]+') = p_city_prefix$o$, $n$t.id like p_city_prefix || '%'$n$, 2),
    (14, 'public._city_week_recap_more', $o$substring(t.id, '^[A-Z]+') = pfx.v$o$, $n$t.id like pfx.v || '%'$n$, 1),
    (15, 'public.pick_hot_sectors', $o$substring(f.id, '^[A-Z]+') = v_prefix$o$, $n$f.id like v_prefix || '%'$n$, 1),
    (16, 'public.pick_hot_sectors', $o$substring(t.id, '^[A-Z]+') = v_prefix$o$, $n$t.id like v_prefix || '%'$n$, 1),
    (17, 'public.onboarding_due', $o$substring(t.id, '^[A-Z]+') = public._city_prefix(o.city)$o$, $n$t.id like public._city_prefix(o.city) || '%'$n$, 1)
  ) v(ord, fn, old_txt, new_txt, cnt) order by ord loop
    v_def := pg_get_functiondef(r.fn::regproc);
    v_n := (length(v_def) - length(replace(v_def, r.old_txt, ''))) / length(r.old_txt);
    if v_n <> r.cnt then
      raise exception '%: expected % match(es), found % — function changed, stop', r.fn, r.cnt, v_n;
    end if;
    execute replace(v_def, r.old_txt, r.new_txt);
  end loop;
end
$mig$;

drop index if exists public.territories_city_owner_idx;
alter function public._city_prefix(text) set search_path = public;
alter function public._city_tz(text) set search_path = public;
alter function public._prefix_city(text) set search_path = public;

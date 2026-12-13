-- 13.12.2026 вечер: нагрузка на базу после 4-й волны городов (148 тыс. секторов).
-- 1) Помощники города без SET search_path: SQL-функция с SET не встраивается, и в условиях вида
--    «x like public._city_prefix(col) || '%'» она вызывалась на КАЖДОЙ строке (4,8 с на подсчёт секторов Батуми).
--    Тела функций и так ссылаются на public.city_config полностью, поэтому без SET они безопасны.
-- 2) Индекс по буквам города в коде сектора (B0543 -> 'B', CR0001 -> 'CR') + владелец: «сектора города» без полного прохода.
-- 3) Условия «t.id like <префикс> || '%'» по таблице секторов -> «substring(t.id, '^[A-Z]+') = <префикс>» (идут по индексу).
--    Буквы кода всегда равны префиксу города (проверено на всех 148 286 секторах 13.12.2026).
-- 4) _sync_achievements_for_user (после каждого улова): подсчёт секторов «владелец ИЛИ доля» шёл полным проходом
--    с подзапросом на каждую строку (3,9 с) -> объединение по индексам владельца и долей.
set local lock_timeout = '5s';
alter function public._city_prefix(text) reset search_path;
alter function public._city_tz(text) reset search_path;
alter function public._prefix_city(text) reset search_path;

create index if not exists territories_city_owner_idx on public.territories ((substring(id, '^[A-Z]+')), owner_id);

do $mig$
declare r record; v_def text; v_n int;
begin
  for r in select * from (values
    (0, 'public.onboarding_due', $o$t.id like public._city_prefix(o.city) || '%'$o$, $n$substring(t.id, '^[A-Z]+') = public._city_prefix(o.city)$n$, 1),
    (1, 'public.pick_hot_sectors', $o$t.id like v_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = v_prefix$n$, 1),
    (2, 'public.pick_hot_sectors', $o$f.id like v_prefix || '%'$o$, $n$substring(f.id, '^[A-Z]+') = v_prefix$n$, 1),
    (3, 'public._city_week_recap_more', $o$t.id like pfx.v || '%'$o$, $n$substring(t.id, '^[A-Z]+') = pfx.v$n$, 1),
    (4, 'public._weekly_sector_counts', $o$t.id like p_city_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = p_city_prefix$n$, 2),
    (5, 'public.get_clan', $o$t.id like v_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = v_prefix$n$, 1),
    (6, 'public.get_clan', $o$t2.id like v_prefix || '%'$o$, $n$substring(t2.id, '^[A-Z]+') = v_prefix$n$, 1),
    (7, 'public.list_clans', $o$t.id like (public._city_prefix(c.city)) || '%'$o$, $n$substring(t.id, '^[A-Z]+') = public._city_prefix(c.city)$n$, 1),
    (8, 'public.grant_guardian_awards', $o$t.id like p_city_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = p_city_prefix$n$, 1),
    (9, 'public.admin_set_territory_kind', $o$t.id like v_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = v_prefix$n$, 1),
    (10, 'public.buy_extra_challenge', $o$where id like v_prefix || '%' and is_deleted = false$o$, $n$where substring(id, '^[A-Z]+') = v_prefix and is_deleted = false$n$, 1),
    (11, 'public.swap_challenge', $o$where id like v_prefix || '%' and is_deleted = false$o$, $n$where substring(id, '^[A-Z]+') = v_prefix and is_deleted = false$n$, 1),
    (12, 'public.sync_my_challenges', $o$t2.id like v_prefix || '%'$o$, $n$substring(t2.id, '^[A-Z]+') = v_prefix$n$, 1),
    (13, 'public.compute_challenge_progress', $o$t.id like p_city_prefix || '%'$o$, $n$substring(t.id, '^[A-Z]+') = p_city_prefix$n$, 1),
    (14, 'public._clan_member_left_shares', $o$t.id like public._city_prefix(new.city) || '%'$o$, $n$substring(t.id, '^[A-Z]+') = public._city_prefix(new.city)$n$, 1),
    (15, 'public.submit_geo_guess', $o$id like public._city_prefix(v_city) || '%'$o$, $n$substring(id, '^[A-Z]+') = public._city_prefix(v_city)$n$, 1),
    (16, 'public.compute_challenge_progress', $o$and is_deleted = false and id like p_city_prefix || '%'$o$, $n$and is_deleted = false and substring(id, '^[A-Z]+') = p_city_prefix$n$, 1),
    (17, 'public._sync_achievements_for_user', $o$select count(*) into v_territories_count from public.territories t where t.is_deleted = false and (t.owner_id = p_user_id or exists (select 1 from public.territory_shares s where s.territory_id = t.id and s.user_id = p_user_id));$o$, $n$select count(*) into v_territories_count from (select t.id from public.territories t where t.owner_id = p_user_id and t.is_deleted = false union select s.territory_id from public.territory_shares s join public.territories t on t.id = s.territory_id and t.is_deleted = false where s.user_id = p_user_id) x;$n$, 1)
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

analyze public.territories;

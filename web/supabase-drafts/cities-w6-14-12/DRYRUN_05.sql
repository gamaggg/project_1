do $dry$
declare t0 timestamptz; ms numeric; v text; u uuid; e1 boolean; e2 boolean; e3 boolean; e4 boolean; e5 boolean;
begin
  execute $s0$update public.city_config set water_kinds = array['sea', 'river', 'pond']
 where id = 'sochi' and water_kinds = array['sea', 'river', 'lake', 'pond']$s0$;
  execute $s1$create or replace function public._challenge_eligible(p_uid uuid, p_metric text)
returns boolean
language plpgsql
stable security definer
set search_path to 'public'
as $function$
begin
  if p_metric = 'clan_messages_sent' then
    return exists (select 1 from public.clan_members m where m.user_id = p_uid and m.left_at is null);
  elsif p_metric in ('geo_correct', 'geo_days') then
    return false; -- «Где это?» на паузе с 09.11.2026 (до паузы: есть одобренные панорамы в городе игрока)
  elsif p_metric = 'catch_hot_sector' then
    return exists (select 1 from public.hot_sectors h where h.city = public._profile_city(p_uid));
  elsif p_metric = 'distinct_water_kinds' then
    -- 14.12.2026: only where the city has 3 kinds of water.
    return coalesce(array_length(public._city_water_kinds(public._profile_city(p_uid)), 1), 0) >= 3;
  elsif p_metric = 'sea_and_river' then
    -- 14.12.2026: only where the city has both sea and river.
    return public._city_water_kinds(public._profile_city(p_uid)) @> array['sea', 'river'];
  elsif p_metric = 'treasury_collected' then
    return not coalesce((select e.enabled from public.clan_economy e where e.id = 1), false);
  elsif p_metric in ('buff_rsvp', 'catch_in_buff') then
    return exists (
      select 1 from public.clan_members m join public.clan_buffs b on b.clan_id = m.clan_id
      where m.user_id = p_uid and m.left_at is null and b.starts_at > now() - interval '14 days' and public._clan_econ_on(m.clan_id)
    );
  elsif p_metric in ('clan_deposit', 'catch_clan_shared', 'catch_hq_sector', 'clan_catches', 'siege_broken', 'catch_enemy_hq', 'clan_recruit') then
    return exists (select 1 from public.clan_members m where m.user_id = p_uid and m.left_at is null and public._clan_econ_on(m.clan_id));
  end if;
  return true;
end;
$function$$s1$;
  t0 := clock_timestamp();
  select string_agg(id || ':' || array_to_string(public._city_water_kinds(id), '/'), ' ' order by id) into v from public.city_config;
  ms := extract(epoch from clock_timestamp() - t0) * 1000;
  select id into u from public.profiles where city = 'moscow' limit 1;
  e1 := public._challenge_eligible(u, 'distinct_water_kinds');
  update public.profiles set city = 'larnaca' where id = u; e2 := public._challenge_eligible(u, 'sea_and_river');
  update public.profiles set city = 'sochi' where id = u; e3 := public._challenge_eligible(u, 'distinct_water_kinds'); e4 := public._challenge_eligible(u, 'sea_and_river');
  update public.profiles set city = 'batumi' where id = u; e5 := public._challenge_eligible(u, 'sea_and_river');
  raise exception 'DRYRUN05 OK (откат): msk_collector=% larnaca_dvust=% sochi_collector=% sochi_dvust=% batumi_dvust=% all_cities_ms=% sochi_cfg=% | %', e1, e2, e3, e4, e5, round(ms), (select array_to_string(water_kinds, '/') from public.city_config where id = 'sochi'), v;
end $dry$;

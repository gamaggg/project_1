-- 14.12.2026 · Weekly challenges about kinds of water were handed out where they cannot be done:
--  * «Коллекционер вод» (distinct_water_kinds, catches in 3 kinds of water a week) in cities with fewer than 3 kinds:
--    Baku, Issyk-Kul, Kutaisi now (2 each); after the
--    5–6 waves Rhodes and Bari (sea only), Kemer, Kas, Rize, Cherepovets, Shkoder, Podgorica, Gyumri, Osh.
--  * «Двустихийник» (sea_and_river: a catch at sea and one on a river) in Larnaca, which has no river (it was given
--    to «sea + any fresh water» cities; the wave 6 draft is fixed the same way for Palma and Kemer).
-- Both are now given only where the player's city has those kinds of water (city_config.water_kinds, which the city
-- generator fills from the sectors; reading the sectors here instead took 0.2 s a city). Everything else in _challenge_eligible is
-- as it was. Challenges already handed out this week stay; the Larnaca row stays and is just never picked.
-- Sochi's config lists a lake, but the city has no lake sectors: the challenge, and the «all waters of the city»
-- achievement (_sync_achievements_for_user reads the same list), could never be done there. Its real kinds
-- (checked against the sectors of all 71 cities on 14.12.2026; Sochi is the only mismatch):
update public.city_config set water_kinds = array['sea', 'river', 'pond']
 where id = 'sochi' and water_kinds = array['sea', 'river', 'lake', 'pond'];

create or replace function public._challenge_eligible(p_uid uuid, p_metric text)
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
$function$;

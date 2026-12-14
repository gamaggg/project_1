-- Rollback of 05: _challenge_eligible as it was on 14.12.2026 («Коллекционер вод» in every city).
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
update public.city_config set water_kinds = array['sea', 'river', 'lake', 'pond']
 where id = 'sochi' and water_kinds = array['sea', 'river', 'pond'];

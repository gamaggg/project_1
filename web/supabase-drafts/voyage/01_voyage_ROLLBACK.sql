-- Откат «Кругосветки»: всё новое, старые функции не менялись.
select cron.unschedule('voyage-tick') where exists (select 1 from cron.job where jobname = 'voyage-tick');
select cron.unschedule('voyage-settle') where exists (select 1 from cron.job where jobname = 'voyage-settle');
drop function if exists public.voyage_settle_tick();
drop function if exists public._voyage_settle_month(date);
drop function if exists public.voyage_tick();
drop function if exists public._voyage_home_port(text);
drop function if exists public.get_world_voyage();
drop function if exists public._voyage_position(text, int);
drop function if exists public._voyage_clan_km(bigint, date);
drop function if exists public._voyage_month_end(date);
drop function if exists public._voyage_week_month(text, timestamptz);
drop function if exists public._voyage_league(int);
drop function if exists public._voyage_member_km(bigint, uuid, timestamptz, timestamptz);
drop function if exists public._voyage_form_groups(date);
drop table if exists public.voyage_frames, public.voyage_month_groups, public.voyage_month_leagues, public.voyage_events, public.voyage_progress, public.voyage_seasons, public.voyage_city_months, public.voyage_months, public.voyage_home_ports, public.voyage_ports, public.voyage_config;
-- Награды и уведомления, если успели появиться:
-- delete from public.user_awards where kind in ('voyage_lap', 'voyage_city_month');
-- delete from public.notifications where kind like 'clan_voyage_%';

-- Магазин клана: прежняя clan_shop_equip (живая на 18.12.2026, без рамки «Кругосветка»). Рамку «Кругосветка» снять
-- с гербов до отката таблиц: update public.clan_equipped e set frame = f.prev_frame from public.voyage_frames f where f.clan_id = e.clan_id and e.frame = 'frame_voyage';
CREATE OR REPLACE FUNCTION public.clan_shop_equip(p_kind text, p_item text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_clan bigint;
begin
  select clan_id into v_clan from public._my_clan_membership(auth.uid());
  perform public._clan_leader_check(v_clan);
  if p_kind not in ('clan_skin', 'boat', 'frame') then raise exception 'CLAN:bad_item'; end if;
  if p_item = 'frame_champion' then
    if p_kind <> 'frame' or (select public._clan_level(xp) from public.clans where id = v_clan) < 10 then
      raise exception 'CLAN:not_owned';
    end if;
  elsif p_item is not null and not exists (
    select 1 from public.clan_items ci cross join lateral public._clan_shop_item(ci.item_id) s
     where ci.clan_id = v_clan and ci.item_id = p_item and s.kind = p_kind) then
    raise exception 'CLAN:not_owned';
  end if;
  insert into public.clan_equipped (clan_id) values (v_clan) on conflict do nothing;
  update public.clan_equipped set
    skin = case when p_kind = 'clan_skin' then p_item else skin end,
    boat = case when p_kind = 'boat' then p_item else boat end,
    frame = case when p_kind = 'frame' then p_item else frame end,
    updated_at = now()
  where clan_id = v_clan;
end $function$;

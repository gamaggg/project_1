-- Rollback of 01_siege_minutes.sql: the function as it was before 13.12 (no minutes in clan_hq_siege).
-- The added «minutes» in old notifications is harmless and stays.
set local lock_timeout = '3s';

CREATE OR REPLACE FUNCTION public.clan_hq_attack(p_territory_id text, p_attacker uuid, p_defense_left integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_hq public.clan_hq; v_s public.clan_sieges; v_att_clan bigint; v_enemy public.clans; v_minutes int;
begin
  select * into v_hq from public.clan_hq where territory_id = p_territory_id;
  if v_hq.clan_id is null then return false; end if;
  if exists (select 1 from public.clan_members cm where cm.clan_id = v_hq.clan_id and cm.user_id = p_attacker and cm.left_at is null) then return false; end if;
  if p_defense_left > 0 then return false; end if;
  select * into v_s from public.clan_sieges where territory_id = p_territory_id;
  if v_s.territory_id is not null then return true; end if;
  v_minutes := 90 + (case public._clan_project_level(v_hq.clan_id, 'beacon') when 1 then 10 when 2 then 20 when 3 then 30 else 0 end);
  insert into public.clan_sieges (territory_id, clan_id, attacker_id, ends_at)
  values (p_territory_id, v_hq.clan_id, p_attacker, now() + make_interval(mins => v_minutes));
  perform public._clan_notify(cm.user_id, 'clan_hq_siege', p_attacker, v_hq.clan_id, jsonb_build_object('territory_id', p_territory_id))
    from public.clan_members cm where cm.clan_id = v_hq.clan_id and cm.left_at is null;
  -- 20.11: the attacker's clan hears of the siege too (all but the attacker).
  v_att_clan := public._clan_hq_attacker_clan(p_attacker, p_territory_id);
  if v_att_clan is not null and v_att_clan <> v_hq.clan_id then
    select * into v_enemy from public.clans where id = v_hq.clan_id;
    perform public._clan_notify(cm.user_id, 'clan_hq_siege_ours', p_attacker, v_att_clan,
        jsonb_build_object('territory_id', p_territory_id, 'enemy', v_enemy.name, 'enemy_crest', v_enemy.crest, 'minutes', v_minutes))
      from public.clan_members cm where cm.clan_id = v_att_clan and cm.left_at is null and cm.user_id <> p_attacker;
  end if;
  return true;
end $function$;

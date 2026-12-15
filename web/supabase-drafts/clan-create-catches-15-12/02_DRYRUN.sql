-- Dry run: applies 01 and rolls back by raising. Checks a player with >=3 catches and <3 sectors.
do $dry$
declare u_ok uuid; u_low uuid; e_ok jsonb; e_low jsonb; err_low text := 'none'; acl text;
begin
  execute $mig$-- 15.12.2026: a clan is created from 3 catches, not 3 captured sectors.
-- Same signatures (CREATE OR REPLACE keeps grants; neither function has DEFAULTs).
-- get_clan_eligibility keeps 'sectors' (the bar for joining clans with min_sectors) and adds 'catches'/'catches_needed'.

create or replace function public._catches_count(p_user_id uuid)
 returns integer
 language sql
 stable
as $function$
  select count(*)::int from public.catches c where c.user_id = p_user_id;
$function$;
revoke execute on function public._catches_count(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_clan_eligibility()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_city text;
  v_last_left timestamptz;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  v_city := public._profile_city(v_uid);
  select max(cm.left_at) into v_last_left from public.clan_members cm
  where cm.user_id = v_uid and cm.city = v_city and cm.left_reason in ('left', 'kicked');
  return jsonb_build_object(
    'sectors', public._claimed_sectors_count(v_uid),
    'catches', public._catches_count(v_uid),
    'catches_needed', 3,
    'coins', (select p.coins from public.profiles p where p.id = v_uid),
    'price', 700,
    'in_clan', exists (select 1 from public.clan_members cm where cm.user_id = v_uid and cm.left_at is null and cm.city = v_city),
    'cooldown_until', case when v_last_left > now() - interval '24 hours' then v_last_left + interval '24 hours' end
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_clan(p_name text, p_motto text, p_crest jsonb, p_background text, p_join_type text, p_min_sectors integer)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_city text;
  v_blocked boolean;
  v_problem text;
  v_motto text := nullif(btrim(coalesce(p_motto, '')), '');
  v_clan_id bigint;
  v_last_left timestamptz;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select coalesce(p.city, 'batumi'), p.is_blocked into v_city, v_blocked from public.profiles p where p.id = v_uid;
  if coalesce(v_blocked, false) then raise exception 'CLAN:blocked'; end if;
  if exists (select 1 from public.clan_members cm where cm.user_id = v_uid and cm.left_at is null and cm.city = v_city) then
    raise exception 'CLAN:in_clan';
  end if;
  select max(cm.left_at) into v_last_left from public.clan_members cm
  where cm.user_id = v_uid and cm.city = v_city and cm.left_reason in ('left', 'kicked');
  if v_last_left > now() - interval '24 hours' then raise exception 'CLAN:cooldown'; end if;
  if public._catches_count(v_uid) < 3 then raise exception 'CLAN:not_enough_catches'; end if;

  v_problem := public._clan_name_problem(p_name, null);
  if v_problem is not null then raise exception 'CLAN:%', v_problem; end if;
  if v_motto is not null then
    v_problem := public.moderate_text(v_motto, 'clan_motto');
    if v_problem is not null then raise exception 'CLAN:motto_%', v_problem; end if;
  end if;
  v_problem := public._clan_crest_problem(p_crest, 1);
  if v_problem is not null then raise exception 'CLAN:%', v_problem; end if;
  if coalesce(public._clan_item_level('background', p_background), 99) > 1 then raise exception 'CLAN:background_locked'; end if;
  if p_join_type not in ('open', 'request', 'invite') or p_min_sectors not in (0, 1, 3, 5, 10) then
    raise exception 'CLAN:settings_invalid';
  end if;

  update public.profiles set coins = coins - 700 where id = v_uid and coins >= 700;
  if not found then raise exception 'CLAN:not_enough_coins'; end if;
  insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, -700, 'clan_create', 'Создание клана');

  insert into public.clans (city, name, name_key, motto, crest, background, join_type, min_sectors, created_by)
  values (v_city, btrim(p_name), public._clan_name_key(p_name), v_motto,
          jsonb_build_object('shape', p_crest->>'shape', 'symbol', p_crest->>'symbol', 'primary', p_crest->>'primary', 'secondary', p_crest->>'secondary'),
          p_background, p_join_type, p_min_sectors, v_uid)
  returning id into v_clan_id;

  insert into public.clan_members (clan_id, user_id, role) values (v_clan_id, v_uid, 'leader');
  insert into public.clan_events (clan_id, kind, actor_id) values (v_clan_id, 'created', v_uid);
  delete from public.clan_join_requests r where r.user_id = v_uid and r.clan_id in (select c.id from public.clans c where c.city = v_city);
  delete from public.clan_invites i where i.user_id = v_uid and i.clan_id in (select c.id from public.clans c where c.city = v_city);
  return v_clan_id;
end;
$function$;
$mig$;
  -- no clan, >=3 catches, <3 captured sectors
  select c.user_id into u_ok from public.catches c
   where not exists (select 1 from public.clan_members cm where cm.user_id = c.user_id and cm.left_at is null)
   group by c.user_id having count(*) >= 3 and public._claimed_sectors_count(c.user_id) < 3 limit 1;
  -- no clan, <3 catches
  select p.id into u_low from public.profiles p
   where not exists (select 1 from public.clan_members cm where cm.user_id = p.id and cm.left_at is null)
     and public._catches_count(p.id) < 3 limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', u_ok, 'role', 'authenticated')::text, true);
  e_ok := public.get_clan_eligibility() - 'coins';
  perform set_config('request.jwt.claims', json_build_object('sub', u_low, 'role', 'authenticated')::text, true);
  e_low := public.get_clan_eligibility() - 'coins';
  begin
    perform public.create_clan('Пробный клан', null, '{"shape":"shield","symbol":"fish","primary":"#000","secondary":"#fff"}', 'default', 'open', 0);
  exception when others then err_low := sqlerrm; end;
  select string_agg(grantee || ':' || privilege_type, ',' order by grantee) into acl
    from information_schema.routine_privileges where routine_schema = 'public' and routine_name in ('get_clan_eligibility', 'create_clan', '_catches_count');
  raise exception 'DRYRUN ok_user=% low_user=% | low create error=% | grants=%', e_ok, e_low, err_low, acl;
end;
$dry$;

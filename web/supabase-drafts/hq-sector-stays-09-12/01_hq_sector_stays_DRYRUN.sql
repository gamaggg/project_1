do $dry$
declare
  r text := '';
  v_owner uuid; v_leader uuid; v_next uuid; v_after uuid; v_n int; v_role text; v_t0 timestamptz := clock_timestamp();
begin
  execute $m$create or replace function public._clan_member_left_hq()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_tid text;
  v_next uuid;
begin
  if old.left_at is null and new.left_at is not null then
    select h.territory_id into v_tid
    from public.clan_hq h
    join public.territories t on t.id = h.territory_id
    where h.clan_id = new.clan_id and t.owner_id = new.user_id and not t.is_deleted;
    if v_tid is null then return new; end if;

    select cm.user_id into v_next
    from public.clan_members cm
    where cm.clan_id = new.clan_id and cm.left_at is null and cm.user_id <> new.user_id
    order by array_position(array['leader', 'co_leader', 'elder', 'member'], cm.role), cm.joined_at
    limit 1;
    if v_next is null then return new; end if;

    update public.territories set owner_id = v_next where id = v_tid;
  end if;
  return new;
end;
$function$$m$;
  execute $m$revoke all on function public._clan_member_left_hq() from public, anon, authenticated$m$;
  execute $m$drop trigger if exists clan_members_left_xhq on public.clan_members$m$;
  execute $m$create trigger clan_members_left_xhq
  after update of left_at on public.clan_members
  for each row execute function public._clan_member_left_hq()$m$;

  -- 1) клан 34, B0543: хозяин сектора штаба (участник, у сектора 1 доля) выходит сам
  select owner_id into v_owner from territories where id = 'B0543';
  select user_id into v_leader from clan_members where clan_id = 34 and left_at is null and role = 'leader';
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  perform leave_clan(34);
  select owner_id into v_after from territories where id = 'B0543';
  select count(*) into v_n from notifications where territory_id = 'B0543' and kind = 'sector_lost' and created_at >= v_t0;
  r := r || '1) выход хозяина B0543: сектор у главы: ' || (v_after = v_leader) || ', долей: ' || (select count(*) from territory_shares where territory_id = 'B0543') || ', «сектор забрали»: ' || v_n || ', штаб на месте: ' || exists(select 1 from clan_hq where clan_id = 34 and territory_id = 'B0543');

  -- 2) клан 39, M1700: сектор отдаём главе, глава выходит — сектор тому, кто станет главой
  select user_id into v_leader from clan_members where clan_id = 39 and left_at is null and role = 'leader';
  update territories set owner_id = v_leader where id = 'M1700';
  select user_id into v_next from clan_members where clan_id = 39 and left_at is null and user_id <> v_leader
    order by array_position(array['leader','co_leader','elder','member'], role), joined_at limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', v_leader, 'role', 'authenticated')::text, true);
  perform leave_clan(39);
  select owner_id into v_after from territories where id = 'M1700';
  select role into v_role from clan_members where clan_id = 39 and user_id = v_after and left_at is null;
  r := r || E'\n2) выход главы с сектором M1700: сектор у следующего: ' || (v_after = v_next) || ', его роль теперь: ' || coalesce(v_role, '-');

  -- 3) клан 36, M4083: глава исключает хозяина сектора штаба
  select owner_id into v_owner from territories where id = 'M4083';
  select user_id into v_leader from clan_members where clan_id = 36 and left_at is null and role = 'leader';
  perform set_config('request.jwt.claims', json_build_object('sub', v_leader, 'role', 'authenticated')::text, true);
  perform kick_clan_member(v_owner, 36);
  select owner_id into v_after from territories where id = 'M4083';
  r := r || E'\n3) исключение хозяина M4083: сектор у главы: ' || (v_after = v_leader);

  -- 4) клан 35: выходит участник без сектора штаба — штаб не трогаем
  select owner_id into v_owner from territories where id = 'M2579';
  select cm.user_id into v_next from clan_members cm where cm.clan_id = 35 and cm.left_at is null and cm.role = 'member' and cm.user_id <> v_owner limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', v_next, 'role', 'authenticated')::text, true);
  perform leave_clan(35);
  r := r || E'\n4) выход обычного участника клана 35: хозяин M2579 прежний: ' || ((select owner_id from territories where id = 'M2579') = v_owner);

  r := r || E'\n5) anon/authenticated могут вызвать функцию: ' || has_function_privilege('anon', 'public._clan_member_left_hq()', 'execute') || '/' || has_function_privilege('authenticated', 'public._clan_member_left_hq()', 'execute');
  raise exception 'ПРОГОН (всё откатано):%', E'\n' || r;
end $dry$;

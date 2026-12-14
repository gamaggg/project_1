do $dry$
declare cl bigint; ws timestamptz; p0 int; p1 int; m0 int; m1 int; r text; city text;
begin
  -- a clan with a claimed task this week, else the first clan with a task this week, marked claimed for the test
  select q.clan_id, c.city into cl, city from public.clan_quests q join public.clans c on c.id = q.clan_id
   where c.disbanded_at is null and q.week_start = public._city_week_start(c.city) order by q.claimed_at nulls last limit 1;
  ws := public._city_week_start(city);
  select coalesce(sum(points), 0), coalesce(sum(meters), 0) into p0, m0 from public._clan_week_events(cl, ws);
  select x::text into r from public._clan_race_state(cl, ws) x;
  execute $s0$create or replace function public._clan_week_events(p_clan_id bigint, p_week_start timestamp with time zone)
returns table(user_id uuid, at timestamp with time zone, kind text, meters integer, points integer)
language sql
stable
set search_path to 'public'
as $function$
  with clan as (
    select c.id, public._city_prefix(c.city) as prefix
    from public.clans c where c.id = p_clan_id
  )
  select k.user_id, k.caught_at, 'catch'::text, case when public._clan_buff_on_at(clan.id, k.user_id, k.caught_at) then 15 else 10 end, 1
  from clan
  join public.clan_members cm on cm.clan_id = clan.id
  join public.catches k on k.user_id = cm.user_id
  where cm.joined_at <= k.caught_at and (cm.left_at is null or cm.left_at > k.caught_at)
    and k.caught_at >= p_week_start and k.caught_at < p_week_start + interval '7 days'
    and k.territory_id like clan.prefix || '%'
  union all
  select al.user_id, al.created_at, 'capture'::text,
    case when exists (
      select 1 from public.clan_members pm
      where pm.user_id = al.previous_owner_id and pm.clan_id <> p_clan_id
        and pm.joined_at <= al.created_at and (pm.left_at is null or pm.left_at > al.created_at)
    ) then 50 else 30 end * (case when public._clan_buff_on_at(clan.id, al.user_id, al.created_at) then 3 else 2 end) / 2,
    3
  from clan
  join public.clan_members cm on cm.clan_id = clan.id
  join public.activity_log al on al.user_id = cm.user_id and al.kind = 'claim'
  where cm.joined_at <= al.created_at and (cm.left_at is null or cm.left_at > al.created_at)
    and al.created_at >= p_week_start and al.created_at < p_week_start + interval '7 days'
    and al.territory_id like clan.prefix || '%'
  union all
  select uc.user_id, uc.completed_at, 'challenge'::text, 20, 2
  from clan
  join public.clan_members cm on cm.clan_id = clan.id
  join public.user_challenges uc on uc.user_id = cm.user_id and uc.completed_at is not null
  where cm.joined_at <= uc.completed_at and (cm.left_at is null or cm.left_at > uc.completed_at)
    and uc.completed_at >= p_week_start and uc.completed_at < p_week_start + interval '7 days'
    -- Челлендж — клану того города, где сделан улов, закрывший его (последний
    -- улов игрока к этому моменту): у игрока может быть клан в каждом городе,
    -- а выполнение засчитывается одному. Без уловов — город профиля.
    and coalesce(
      (select public._sector_prefix(k.territory_id) from public.catches k
       where k.user_id = uc.user_id and k.caught_at <= uc.completed_at
       order by k.caught_at desc limit 1),
      public._city_prefix((select p.city from public.profiles p where p.id = uc.user_id))
    ) = clan.prefix
  union all
  -- 14.12.2026: задание недели клана, когда награду забрали, — клану целиком (user_id null): +50 м, +5 очков.
  select null::uuid, q.claimed_at, 'quest'::text, 50, 5
  from public.clan_quests q
  where q.clan_id = p_clan_id and q.claimed_at is not null
    and q.claimed_at >= p_week_start and q.claimed_at < p_week_start + interval '7 days';
$function$$s0$;
  execute $s1$create or replace function public._clan_war_events(p_clan_id bigint, p_week_start timestamp with time zone)
returns table(user_id uuid, at timestamp with time zone, kind text, meters integer, points integer)
language sql
stable security definer
set search_path to 'public'
as $function$
  select e.user_id, e.at, e.kind, e.meters, e.points
  from public._clan_week_events(p_clan_id, p_week_start) e
  where not public._clan_war_mode(p_week_start)
  union all
  select e.user_id, e.at, e.kind, e.meters, e.points
  from public._clan_week_events(p_clan_id, p_week_start) e
  join public.clan_wars w on w.clan_id = p_clan_id and w.week_start = p_week_start
  join public.clan_war_members m on m.war_id = w.id and m.user_id = e.user_id
  where public._clan_war_mode(p_week_start) and e.at >= greatest(w.started_at, m.added_at)
  union all
  -- 14.12.2026: задание клана (user_id null) — не за игрока из состава, а клану; считается с начала битвы.
  select e.user_id, e.at, e.kind, e.meters, e.points
  from public._clan_week_events(p_clan_id, p_week_start) e
  join public.clan_wars w on w.clan_id = p_clan_id and w.week_start = p_week_start
  where public._clan_war_mode(p_week_start) and e.user_id is null and e.at >= w.started_at
$function$$s1$;
  update public.clan_quests set claimed_at = coalesce(claimed_at, now()) where clan_id = cl and week_start = ws;
  select coalesce(sum(points), 0), coalesce(sum(meters), 0) into p1, m1 from public._clan_week_events(cl, ws);
  raise exception 'DRYRUN CLAN QUEST OK (откат): clan=% week=% points %->% meters %->% | quest rows=% | war_events quest rows=% | race_state before=% after=% | chest_points=% | candidates_ok=%',
    cl, ws, p0, p1, m0, m1,
    (select count(*) from public._clan_week_events(cl, ws) where kind = 'quest'),
    (select count(*) from public._clan_war_events(cl, ws) where kind = 'quest'),
    r, (select x::text from public._clan_race_state(cl, ws) x),
    (public.get_clan_chest(cl))->>'points',
    (select count(*) from public._clan_week_events(cl, ws) e where e.user_id is null) = 1;
end $dry$;

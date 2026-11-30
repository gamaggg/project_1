-- Результат 30.11.2026 (запуск через execute_sql; в запуске 03 собиралась из живой функции через replace двух payload,
-- блок сверки откатов не запускался):
-- ПРОГОН (всё откатано): 01 M4083 защита 0 → 2, изменилось секторов 2 [B1413:1→3, M4083:0→2], view 29 мс → 15 мс
-- | 02 цель метров Fish-hook 8 → 6, награда метры 286 / сектора 130
-- | 03 сундук {"xp": 60, "tier": 4, "coins": 120, …} ; битва {"xp": 70, "coins": 200, "place": 1, "finished": true, "trophies": 40, …}
-- Прогон 01–03 и их откатов в одной транзакции, которая всегда откатывается (30.11.2026).
-- Ответ — в тексте ошибки «ПРОГОН …».
do $dry$
declare
  leader uuid := '09c12425-6524-4ca8-b0dc-93433d5f027e'; -- глава Fish-hook
  o_view text; o_ens text; o_claim text; o_settle text;
  def_before int; def_after int; changed int; changed_ids text;
  t0 timestamptz; ms_before numeric; ms_after numeric;
  tgt_before int; tgt_after int; reward int; reward_sectors int;
  chest jsonb; race jsonb; same text;
begin
  set local lock_timeout = '3s';
  o_view := pg_get_viewdef('public.territories_with_stats'::regclass, true);
  o_ens := pg_get_functiondef('public._clan_quest_ensure'::regproc);
  o_claim := pg_get_functiondef('public.clan_quest_claim'::regproc);
  o_settle := pg_get_functiondef('public._settle_clan_week_at'::regproc);

  create temp table dry_def on commit drop as select id, defense from public.territories_with_stats where owner_id is not null;
  t0 := clock_timestamp(); perform count(*) from public.territories_with_stats where defense > 0; ms_before := extract(epoch from clock_timestamp() - t0) * 1000;
  select defense into def_before from public.territories_with_stats where id = 'M4083';
  select target into tgt_before from public.clan_quests where clan_id = 36 and week_start = public._clan_week_start(36);

  -- 01
  execute $x1$
-- 30.11.2026. «Крепость» в цифре защиты на экране.
-- Сервер (confirm_catch) считает износ защиты штаба правильно: по 1 в 2/3/5 дн. по уровню Крепости
-- (_clan_hq_decay_days). А представление territories_with_stats, из которого приложение берёт
-- «Защиту N из 3» (экран сектора, штаб клана, карта), делило всегда на сутки. Поэтому у Fish-hook
-- (Крепость 2: по 1 в 3 дн.) через двое суток на экране было «1 из 3», хотя на сервере ещё 3.
-- Правка: та же формула, что у _clan_hq_decay_days, прямо в представлении (функции закрыты для
-- anon/authenticated, а таблицы представление читает от имени владельца). Остальное без изменений.
-- CREATE OR REPLACE VIEW: те же столбцы в том же порядке, гранты сохраняются.

create or replace view public.territories_with_stats as
 SELECT t.id,
    t.kind,
    t.lat,
    t.lng,
    t.owner_id,
    t.claimed_at,
    t.created_at,
    COALESCE(c.catch_count, 0::bigint) AS catch_count,
    c.last_catch_at,
    t.is_deleted,
    t.corners,
    p.avatar_url AS owner_avatar_url,
    p.display_name AS owner_display_name,
    t.shield_until,
    p.equipped_skin AS owner_equipped_skin,
    cm.clan_id AS owner_clan_id,
    cl.name AS owner_clan_name,
    cl.crest AS owner_clan_crest,
    sh.co_holders,
        CASE
            WHEN (EXISTS ( SELECT 1
               FROM territory_shares s
              WHERE s.territory_id = t.id)) THEN ( SELECT ch.user_id
               FROM catches ch
              WHERE ch.territory_id = t.id AND (ch.user_id = t.owner_id OR (EXISTS ( SELECT 1
                       FROM territory_shares s2
                      WHERE s2.territory_id = t.id AND s2.user_id = ch.user_id)))
              ORDER BY ch.caught_at DESC
             LIMIT 1)
            ELSE NULL::uuid
        END AS capturer_id,
    hs.hot_until,
    lg.legend_id,
        CASE
            WHEN t.owner_id IS NULL THEN 0
            ELSE GREATEST(0, t.defense - floor(EXTRACT(epoch FROM now() - COALESCE(t.defense_at, now())) / (86400 * COALESCE(hd.decay_days, 1))::numeric)::integer)
        END AS defense,
    p.territory_color AS owner_territory_color,
    t.kind_changed_at
   FROM territories t
     LEFT JOIN ( SELECT catches.territory_id,
            count(*) AS catch_count,
            max(catches.caught_at) AS last_catch_at
           FROM catches
          GROUP BY catches.territory_id) c ON c.territory_id = t.id
     LEFT JOIN profiles p ON p.id = t.owner_id
     LEFT JOIN clan_members cm ON cm.user_id = t.owner_id AND cm.left_at IS NULL AND cm.city = _prefix_city("left"(t.id, 1))
     LEFT JOIN clans cl ON cl.id = cm.clan_id
     LEFT JOIN ( SELECT s.territory_id,
            jsonb_agg(jsonb_build_object('id', s.user_id, 'avatar_url', sp.avatar_url, 'display_name', sp.display_name, 'equipped_skin', sp.equipped_skin, 'territory_color', sp.territory_color) ORDER BY s.joined_at) AS co_holders
           FROM territory_shares s
             JOIN profiles sp ON sp.id = s.user_id
          GROUP BY s.territory_id) sh ON sh.territory_id = t.id
     LEFT JOIN ( SELECT hs_1.territory_id,
            max(hs_1.ends_at) AS hot_until
           FROM hot_sectors hs_1
          WHERE now() >= hs_1.starts_at AND now() < hs_1.ends_at
          GROUP BY hs_1.territory_id) hs ON hs.territory_id = t.id
     LEFT JOIN ( SELECT DISTINCT ON (x.territory_id) x.territory_id,
            x.user_id AS legend_id
           FROM ( SELECT c_1.territory_id,
                    c_1.user_id,
                    count(*) AS n,
                    min(c_1.caught_at) AS first_at
                   FROM catches c_1
                     JOIN profiles lp ON lp.id = c_1.user_id AND NOT COALESCE(lp.is_blocked, false)
                  WHERE c_1.caught_at > (now() - '90 days'::interval)
                  GROUP BY c_1.territory_id, c_1.user_id
                 HAVING count(*) >= 10) x
          ORDER BY x.territory_id, x.n DESC, x.first_at) lg ON lg.territory_id = t.id
     -- 30.11.2026: штаб клана с Крепостью тает медленнее (как _clan_hq_decay_days: ур. 1/2/3 → 2/3/5 дн.).
     LEFT JOIN ( SELECT h.territory_id,
                CASE COALESCE((tr.projects ->> 'fort')::integer, 0)
                    WHEN 1 THEN 2
                    WHEN 2 THEN 3
                    WHEN 3 THEN 5
                    ELSE 1
                END AS decay_days
           FROM clan_hq h
             LEFT JOIN clan_treasury tr ON tr.clan_id = h.clan_id
             JOIN clan_economy e ON e.id = 1
          WHERE e.enabled OR h.clan_id = ANY (e.pilot_clans)) hd ON hd.territory_id = t.id
  ORDER BY t.id;

$x1$;
  t0 := clock_timestamp(); perform count(*) from public.territories_with_stats where defense > 0; ms_after := extract(epoch from clock_timestamp() - t0) * 1000;
  select defense into def_after from public.territories_with_stats where id = 'M4083';
  select count(*), string_agg(v.id || ':' || d.defense || '→' || v.defense, ', ') into changed, changed_ids
    from public.territories_with_stats v join dry_def d on d.id = v.id where v.defense <> d.defense;

  -- 02
  execute $x2$
-- 30.11.2026. Задания недели клана: награда по сложности (решение владельца).
-- Выполнено по всем кланам до правки: сектора 4 из 6, дни 2/6, уловы 1/3, участники 1/4, виды 0/1,
-- редкие 0/3, крупная 0/4, метры 0/5. Было (база, до «Доски заданий»): уловы 150, виды 200, редкие 220,
-- крупная 200, метры 150, участники 180, дни 150, сектора 170.
-- Стало: уловы 150, виды 180, редкие 220, крупная 220, метры 220, участники 150, дни 130, сектора 100.
-- «Метры»: нижняя планка цели 6 м вместо 8 (Fish-hook 16–22.11 набрал 7,4 м вчетвером и не взял).
-- Награда считается в момент сбора (clan_quest_claim), поэтому новые цены действуют и на текущую неделю.
-- Открытые задания «метры» этой недели получают цель по новой формуле (только вниз).
-- Обе функции без параметров со значениями по умолчанию: CREATE OR REPLACE, гранты сохраняются.
-- В приложении те же числа: questReward / questTarget в web/lib/clan2/rules.ts.

CREATE OR REPLACE FUNCTION public._clan_quest_ensure(p_clan_id bigint)
 RETURNS clan_quests
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ws timestamptz := public._clan_week_start(p_clan_id); q public.clan_quests; v_prev text; v_kind text;
  v_active int; v_members int; v_kinds text[] := array['catches', 'species', 'rare', 'big', 'length', 'members', 'days', 'sectors']; v_i int;
begin
  select * into q from public.clan_quests where clan_id = p_clan_id and week_start = v_ws;
  if q.clan_id is not null then return q; end if;
  select kind into v_prev from public.clan_quests where clan_id = p_clan_id and week_start < v_ws order by week_start desc limit 1;
  v_i := abs(hashtext(p_clan_id::text || ':' || v_ws::text)) % 8 + 1;
  v_kind := v_kinds[v_i];
  if v_kind = v_prev then v_kind := v_kinds[v_i % 8 + 1]; end if;
  select count(*) into v_members from public.clan_members cm where cm.clan_id = p_clan_id and cm.left_at is null;
  select count(distinct c.user_id) into v_active from public.catches c
    join public.clan_members cm on cm.user_id = c.user_id and cm.clan_id = p_clan_id and cm.left_at is null
   where c.caught_at > now() - interval '7 days';
  v_active := greatest(1, v_active);
  insert into public.clan_quests (clan_id, week_start, kind, target) values (p_clan_id, v_ws, v_kind,
    case v_kind
      when 'catches' then greatest(20, round(5 * v_active))
      when 'species' then least(12, greatest(5, v_active))
      when 'rare' then greatest(3, round(0.6 * v_active))
      when 'big' then 1
      -- 30.11.2026: от 6 м (было от 8).
      when 'length' then greatest(6, round(1.6 * v_active))
      when 'members' then greatest(3, ceil(v_members * 0.6))
      when 'days' then 4
      else greatest(4, v_active)
    end)
  on conflict do nothing
  returning * into q;
  if q.clan_id is null then select * into q from public.clan_quests where clan_id = p_clan_id and week_start = v_ws; end if;
  return q;
end $function$;

CREATE OR REPLACE FUNCTION public.clan_quest_claim()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_clan bigint; q public.clan_quests; v_reward int; v_board int; v_users uuid[];
begin
  select clan_id into v_clan from public._my_clan_membership(auth.uid());
  perform public._clan_leader_check(v_clan);
  if not public._clan_econ_on(v_clan) then raise exception 'CLAN:treasury_off'; end if;
  q := public._clan_quest_ensure(v_clan);
  perform 1 from public.clan_quests where clan_id = v_clan and week_start = q.week_start for update;
  select * into q from public.clan_quests where clan_id = v_clan and week_start = q.week_start;
  if q.claimed_at is not null then raise exception 'CLAN:quest_claimed'; end if;
  if public._clan_quest_progress(v_clan, q.kind, q.week_start) < q.target then raise exception 'CLAN:quest_open'; end if;
  v_board := case public._clan_project_level(v_clan, 'board') when 1 then 15 when 2 then 30 when 3 then 50 else 0 end;
  -- 30.11.2026: награда по сложности задания.
  v_reward := round((case q.kind when 'catches' then 150 when 'species' then 180 when 'rare' then 220 when 'big' then 220
                      when 'length' then 220 when 'members' then 150 when 'days' then 130 else 100 end) * (100 + v_board) / 100.0);
  v_reward := public._clan_treasury_add(v_clan, v_reward, 'quest', auth.uid(), q.kind || ':' || q.target);
  update public.clan_quests set claimed_at = now(), claimed_by = auth.uid(), reward = v_reward where clan_id = v_clan and week_start = q.week_start;
  select array_agg(distinct c.user_id) into v_users from public.catches c
    join public.clan_members cm on cm.user_id = c.user_id and cm.clan_id = v_clan and cm.left_at is null
   where c.caught_at >= q.week_start;
  perform public._clan_notify_many(v_clan, 'clan_quest_done', auth.uid(), jsonb_build_object('reward', v_reward, 'kind', q.kind), 'users', v_users);
  return v_reward;
end $function$;

-- Открытые «метры» текущей недели: цель по новой формуле, только вниз. Активные — как в _clan_quest_ensure,
-- но окно 7 дней до начала недели (момент создания задания не хранится).
update public.clan_quests q
   set target = least(q.target, greatest(6, round(1.6 * greatest(1, (
     select count(distinct c.user_id) from public.catches c
       join public.clan_members cm on cm.user_id = c.user_id and cm.clan_id = q.clan_id and cm.left_at is null
      where c.caught_at > q.week_start - interval '7 days' and c.caught_at <= q.week_start)))))
 where q.kind = 'length' and q.claimed_at is null and q.week_start = public._clan_week_start(q.clan_id);

$x2$;
  select target into tgt_after from public.clan_quests where clan_id = 36 and week_start = public._clan_week_start(36);
  -- сбор награды от имени главы: цель обнуляем, чтобы задание считалось выполненным
  -- только для прогона: прогресс «выполнен», чтобы глава мог забрать награду (цель 0 запрещена ограничением)
  execute $p$create or replace function public._clan_quest_progress(p_clan_id bigint, p_kind text, p_ws timestamptz) returns numeric language sql stable security definer set search_path to 'public' as $b$ select 999::numeric $b$$p$;
  perform set_config('request.jwt.claims', json_build_object('sub', leader, 'role', 'authenticated')::text, true);
  set local role authenticated;
  reward := public.clan_quest_claim();
  reset role;
  -- то же для «секторов»
  update public.clan_quests set kind = 'sectors', claimed_at = null, claimed_by = null, reward = null where clan_id = 36 and week_start = public._clan_week_start(36);
  set local role authenticated;
  reward_sectors := public.clan_quest_claim();
  reset role;

  -- 03: пересчёт прошлой недели Москвы только для Fish-hook
  execute $x3$
-- 30.11.2026. Опыт клана в «Активности».
-- Опыт клана начисляется только в недельном итоге: сундук — уровень × 15, битва — +40 за финиш и
-- +30/20/10 за 1–3 место (если в битве два клана и больше). В уведомления clan_chest_reward и
-- clan_race_result он не писался, поэтому в ленте были монеты и трофеи, а опыта не было.
-- Правка: в payload добавлен 'xp' (у сундука — его часть, у битвы — её часть). Больше ничего не меняется.
-- Без параметров по умолчанию: CREATE OR REPLACE, гранты сохраняются.

CREATE OR REPLACE FUNCTION public._settle_clan_week_at(p_city text, p_ws timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ws timestamptz := p_ws;
  v_tz text := public._city_tz(p_city);
  v_clans int;
  r record;
  m record;
  v_points int;
  v_members int;
  v_tier int;
  v_chest_coins int;
  v_race_coins int;
  v_trophies int;
  v_xp int;
  v_mult int;
  v_won boolean;
  -- Клан (09): сколько монет клан получил за неделю, для доли в общак.
  v_chest_pool int;
  v_race_pool int;
  v_share int;
  -- 24.11.2026 (Э1): поймал ли участник рыбу за неделю; его монеты битвы.
  v_caught boolean;
  v_member_race int;
begin
  select count(*) into v_clans from public.clans c
  where c.city = p_city and c.disbanded_at is null and c.created_at < v_ws + interval '7 days'
    and not public._clan_race_voided(c.id, v_ws) and public._clan_in_race(c.id, v_ws);

  for r in
    select x.*,
      case when x.voided or not x.in_race then null
           else row_number() over (partition by (x.voided or not x.in_race) order by x.finished_at nulls last, (x.meters::numeric / x.finish) desc, x.trophies desc, x.id)
      end as place
    from (
      select c.id, c.name, c.trophies, s.meters, s.finish, s.finished_at, public._clan_race_voided(c.id, v_ws) as voided,
        public._clan_in_race(c.id, v_ws) as in_race
      from public.clans c
      cross join lateral public._clan_race_state(c.id, v_ws) s
      where c.city = p_city and c.disbanded_at is null and c.created_at < v_ws + interval '7 days'
    ) x
  loop
    if exists (select 1 from public.clan_weeks w where w.clan_id = r.id and w.week_start = v_ws and w.settled_at is not null) then
      continue;
    end if;

    select count(*) into v_members from public.clan_members cm where cm.clan_id = r.id and cm.left_at is null;
    v_chest_pool := 0;
    v_race_pool := 0;
    select coalesce(sum(e.points), 0) into v_points from public._clan_week_events(r.id, v_ws) e;
    v_tier := public._chest_tier(v_points, v_members);
    v_chest_coins := case v_tier when 1 then 20 when 2 then 45 when 3 then 80 when 4 then 120 when 5 then 170 else 0 end;
    v_won := not r.voided and r.in_race and v_clans >= 2 and r.place = 1;
    if r.voided or not r.in_race then
      v_race_coins := 0;
      v_trophies := 0;
      v_xp := v_tier * 15;
    else
      v_race_coins := (case when r.finished_at is not null then 80 else 0 end)
        + (case when v_clans >= 2 then case r.place when 1 then 120 when 2 then 60 when 3 then 30 else 0 end else 0 end);
      v_trophies := (case when r.finished_at is not null then 10 else 0 end)
        + (case when v_clans >= 2 then case r.place when 1 then 30 when 2 then 15 when 3 then 5 else 0 end else 0 end);
      v_xp := v_tier * 15 + (case when r.finished_at is not null then 40 else 0 end)
        + (case when v_clans >= 2 then case r.place when 1 then 30 when 2 then 20 when 3 then 10 else 0 end else 0 end);
    end if;

    for m in
      select cm.user_id,
        coalesce((select sum(e.points) from public._clan_week_events(r.id, v_ws) e where e.user_id = cm.user_id), 0) as pts,
        coalesce((select sum(e.meters) from public._clan_war_events(r.id, v_ws) e where e.user_id = cm.user_id), 0) as mtr
      from public.clan_members cm where cm.clan_id = r.id and cm.left_at is null
    loop
      v_mult := public.coin_multiplier(m.user_id);
      v_caught := exists (select 1 from public.catches c where c.user_id = m.user_id and c.caught_at >= v_ws and c.caught_at < v_ws + interval '7 days');
      v_member_race := case when v_caught then v_race_coins else 0 end;
      if v_chest_coins > 0 and m.pts > 0 and v_caught then
        update public.profiles set coins = coins + v_chest_coins * v_mult where id = m.user_id;
        insert into public.coin_transactions (user_id, amount, reason, label)
        values (m.user_id, v_chest_coins * v_mult, 'clan_chest', 'Сундук клана «' || r.name || '»');
        -- 30.11.2026: + опыт клана за сундук.
        perform public._clan_notify(m.user_id, 'clan_chest_reward', null, r.id, jsonb_build_object('tier', v_tier, 'coins', v_chest_coins * v_mult, 'xp', v_tier * 15));
        v_chest_pool := v_chest_pool + v_chest_coins;
      end if;
      if m.mtr >= 10 and not r.voided and r.in_race then
        if v_member_race > 0 then
          update public.profiles set coins = coins + v_member_race * v_mult where id = m.user_id;
          insert into public.coin_transactions (user_id, amount, reason, label)
          values (m.user_id, v_member_race * v_mult, 'clan_race', 'Битва кланов: ' || r.place || '-е место');
          v_race_pool := v_race_pool + v_member_race;
        end if;
        -- 30.11.2026: + опыт клана за битву (без части сундука).
        perform public._clan_notify(m.user_id, 'clan_race_result', null, r.id,
          jsonb_build_object('place', r.place, 'finished', r.finished_at is not null, 'coins', v_member_race * v_mult, 'trophies', v_trophies, 'no_catch', not v_caught, 'xp', v_xp - v_tier * 15));
        if v_won then
          insert into public.user_awards (user_id, kind, title, subtitle, description, period_key)
          values (m.user_id, 'clan_race_winner', 'Победитель битвы кланов', 'Клан «' || r.name || '»',
            'Клан «' || r.name || '» победил в битве кланов недели '
              || to_char(v_ws at time zone v_tz, 'DD.MM') || '–' || to_char((v_ws + interval '6 days') at time zone v_tz, 'DD.MM') || '.',
            to_char(v_ws at time zone v_tz, 'YYYY-MM-DD'))
          on conflict (user_id, kind, period_key) where period_key is not null do nothing;
        end if;
      end if;
    end loop;

    if public._clan_econ_on(r.id) then
      select e.chest_share into v_share from public.clan_economy e where e.id = 1;
      if floor(v_chest_pool * v_share / 100.0) >= 1 then
        perform public._clan_treasury_add(r.id, floor(v_chest_pool * v_share / 100.0)::int, 'chest_share', null, 'Сундук недели');
      end if;
      if floor(v_race_pool * v_share / 100.0) >= 1 then
        perform public._clan_treasury_add(r.id, floor(v_race_pool * v_share / 100.0)::int, 'race_share', null, 'Битва кланов недели');
      end if;
    end if;
    update public.clans set xp = xp + v_xp, trophies = greatest(0, trophies + v_trophies) where id = r.id;
    insert into public.clan_weeks (clan_id, week_start, chest_points, chest_tier, race_meters, race_finish, race_finished_at, race_place, race_coins, race_trophies, race_won, settled_at)
    values (r.id, v_ws, v_points, v_tier, r.meters, r.finish, r.finished_at, r.place, v_race_coins, v_trophies, v_won, now())
    on conflict (clan_id, week_start) do update set
      chest_points = excluded.chest_points, chest_tier = excluded.chest_tier, race_meters = excluded.race_meters,
      race_finish = excluded.race_finish, race_finished_at = excluded.race_finished_at, race_place = excluded.race_place,
      race_coins = excluded.race_coins, race_trophies = excluded.race_trophies, race_won = excluded.race_won, settled_at = now();
    insert into public.clan_events (clan_id, kind, payload)
    values (r.id, 'week_result', jsonb_build_object('place', r.place, 'tier', v_tier, 'trophies', v_trophies, 'xp', v_xp,
      'finished', r.finished_at is not null, 'voided', r.voided, 'won', v_won, 'in_race', r.in_race));
  end loop;
end;
$function$;

$x3$;
  delete from public.clan_weeks where clan_id = 36 and week_start = '2026-11-22 21:00+00';
  perform public._settle_clan_week_at('moscow', '2026-11-22 21:00+00');
  select payload into chest from public.notifications where kind = 'clan_chest_reward' and user_id = leader order by id desc limit 1;
  select payload into race from public.notifications where kind = 'clan_race_result' and user_id = leader order by id desc limit 1;

  -- откаты: тексты должны совпасть с исходными
  execute $x4$
-- Откат 01: представление как до 30.11.2026 (защита тает по 1 в сутки у всех секторов).

create or replace view public.territories_with_stats as
 SELECT t.id,
    t.kind,
    t.lat,
    t.lng,
    t.owner_id,
    t.claimed_at,
    t.created_at,
    COALESCE(c.catch_count, 0::bigint) AS catch_count,
    c.last_catch_at,
    t.is_deleted,
    t.corners,
    p.avatar_url AS owner_avatar_url,
    p.display_name AS owner_display_name,
    t.shield_until,
    p.equipped_skin AS owner_equipped_skin,
    cm.clan_id AS owner_clan_id,
    cl.name AS owner_clan_name,
    cl.crest AS owner_clan_crest,
    sh.co_holders,
        CASE
            WHEN (EXISTS ( SELECT 1
               FROM territory_shares s
              WHERE s.territory_id = t.id)) THEN ( SELECT ch.user_id
               FROM catches ch
              WHERE ch.territory_id = t.id AND (ch.user_id = t.owner_id OR (EXISTS ( SELECT 1
                       FROM territory_shares s2
                      WHERE s2.territory_id = t.id AND s2.user_id = ch.user_id)))
              ORDER BY ch.caught_at DESC
             LIMIT 1)
            ELSE NULL::uuid
        END AS capturer_id,
    hs.hot_until,
    lg.legend_id,
        CASE
            WHEN t.owner_id IS NULL THEN 0
            ELSE GREATEST(0, t.defense - floor(EXTRACT(epoch FROM now() - COALESCE(t.defense_at, now())) / 86400::numeric)::integer)
        END AS defense,
    p.territory_color AS owner_territory_color,
    t.kind_changed_at
   FROM territories t
     LEFT JOIN ( SELECT catches.territory_id,
            count(*) AS catch_count,
            max(catches.caught_at) AS last_catch_at
           FROM catches
          GROUP BY catches.territory_id) c ON c.territory_id = t.id
     LEFT JOIN profiles p ON p.id = t.owner_id
     LEFT JOIN clan_members cm ON cm.user_id = t.owner_id AND cm.left_at IS NULL AND cm.city = _prefix_city("left"(t.id, 1))
     LEFT JOIN clans cl ON cl.id = cm.clan_id
     LEFT JOIN ( SELECT s.territory_id,
            jsonb_agg(jsonb_build_object('id', s.user_id, 'avatar_url', sp.avatar_url, 'display_name', sp.display_name, 'equipped_skin', sp.equipped_skin, 'territory_color', sp.territory_color) ORDER BY s.joined_at) AS co_holders
           FROM territory_shares s
             JOIN profiles sp ON sp.id = s.user_id
          GROUP BY s.territory_id) sh ON sh.territory_id = t.id
     LEFT JOIN ( SELECT hs_1.territory_id,
            max(hs_1.ends_at) AS hot_until
           FROM hot_sectors hs_1
          WHERE now() >= hs_1.starts_at AND now() < hs_1.ends_at
          GROUP BY hs_1.territory_id) hs ON hs.territory_id = t.id
     LEFT JOIN ( SELECT DISTINCT ON (x.territory_id) x.territory_id,
            x.user_id AS legend_id
           FROM ( SELECT c_1.territory_id,
                    c_1.user_id,
                    count(*) AS n,
                    min(c_1.caught_at) AS first_at
                   FROM catches c_1
                     JOIN profiles lp ON lp.id = c_1.user_id AND NOT COALESCE(lp.is_blocked, false)
                  WHERE c_1.caught_at > (now() - '90 days'::interval)
                  GROUP BY c_1.territory_id, c_1.user_id
                 HAVING count(*) >= 10) x
          ORDER BY x.territory_id, x.n DESC, x.first_at) lg ON lg.territory_id = t.id
  ORDER BY t.id;

$x4$;
  execute $x5$
-- Откат 02: награды и цель «метров» как до 30.11.2026.
-- Цели уже созданных заданий этой недели не возвращаются (снижены только «метры»; вернуть руками при нужде:
-- update public.clan_quests set target = 8 where kind = 'length' and claimed_at is null and week_start = public._clan_week_start(clan_id) and target < 8;).

CREATE OR REPLACE FUNCTION public._clan_quest_ensure(p_clan_id bigint)
 RETURNS clan_quests
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_ws timestamptz := public._clan_week_start(p_clan_id); q public.clan_quests; v_prev text; v_kind text;
  v_active int; v_members int; v_kinds text[] := array['catches', 'species', 'rare', 'big', 'length', 'members', 'days', 'sectors']; v_i int;
begin
  select * into q from public.clan_quests where clan_id = p_clan_id and week_start = v_ws;
  if q.clan_id is not null then return q; end if;
  select kind into v_prev from public.clan_quests where clan_id = p_clan_id and week_start < v_ws order by week_start desc limit 1;
  v_i := abs(hashtext(p_clan_id::text || ':' || v_ws::text)) % 8 + 1;
  v_kind := v_kinds[v_i];
  if v_kind = v_prev then v_kind := v_kinds[v_i % 8 + 1]; end if;
  select count(*) into v_members from public.clan_members cm where cm.clan_id = p_clan_id and cm.left_at is null;
  select count(distinct c.user_id) into v_active from public.catches c
    join public.clan_members cm on cm.user_id = c.user_id and cm.clan_id = p_clan_id and cm.left_at is null
   where c.caught_at > now() - interval '7 days';
  v_active := greatest(1, v_active);
  insert into public.clan_quests (clan_id, week_start, kind, target) values (p_clan_id, v_ws, v_kind,
    case v_kind
      when 'catches' then greatest(20, round(5 * v_active))
      when 'species' then least(12, greatest(5, v_active))
      when 'rare' then greatest(3, round(0.6 * v_active))
      when 'big' then 1
      when 'length' then greatest(8, round(1.6 * v_active))
      when 'members' then greatest(3, ceil(v_members * 0.6))
      when 'days' then 4
      else greatest(4, v_active)
    end)
  on conflict do nothing
  returning * into q;
  if q.clan_id is null then select * into q from public.clan_quests where clan_id = p_clan_id and week_start = v_ws; end if;
  return q;
end $function$;

CREATE OR REPLACE FUNCTION public.clan_quest_claim()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_clan bigint; q public.clan_quests; v_reward int; v_board int; v_users uuid[];
begin
  select clan_id into v_clan from public._my_clan_membership(auth.uid());
  perform public._clan_leader_check(v_clan);
  if not public._clan_econ_on(v_clan) then raise exception 'CLAN:treasury_off'; end if;
  q := public._clan_quest_ensure(v_clan);
  perform 1 from public.clan_quests where clan_id = v_clan and week_start = q.week_start for update;
  select * into q from public.clan_quests where clan_id = v_clan and week_start = q.week_start;
  if q.claimed_at is not null then raise exception 'CLAN:quest_claimed'; end if;
  if public._clan_quest_progress(v_clan, q.kind, q.week_start) < q.target then raise exception 'CLAN:quest_open'; end if;
  v_board := case public._clan_project_level(v_clan, 'board') when 1 then 15 when 2 then 30 when 3 then 50 else 0 end;
  v_reward := round((case q.kind when 'catches' then 150 when 'species' then 200 when 'rare' then 220 when 'big' then 200
                      when 'length' then 150 when 'members' then 180 when 'days' then 150 else 170 end) * (100 + v_board) / 100.0);
  v_reward := public._clan_treasury_add(v_clan, v_reward, 'quest', auth.uid(), q.kind || ':' || q.target);
  update public.clan_quests set claimed_at = now(), claimed_by = auth.uid(), reward = v_reward where clan_id = v_clan and week_start = q.week_start;
  select array_agg(distinct c.user_id) into v_users from public.catches c
    join public.clan_members cm on cm.user_id = c.user_id and cm.clan_id = v_clan and cm.left_at is null
   where c.caught_at >= q.week_start;
  perform public._clan_notify_many(v_clan, 'clan_quest_done', auth.uid(), jsonb_build_object('reward', v_reward, 'kind', q.kind), 'users', v_users);
  return v_reward;
end $function$;

$x5$;
  execute $x6$
-- Откат 03: уведомления недельного итога без опыта клана (как до 30.11.2026).

CREATE OR REPLACE FUNCTION public._settle_clan_week_at(p_city text, p_ws timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ws timestamptz := p_ws;
  v_tz text := public._city_tz(p_city);
  v_clans int;
  r record;
  m record;
  v_points int;
  v_members int;
  v_tier int;
  v_chest_coins int;
  v_race_coins int;
  v_trophies int;
  v_xp int;
  v_mult int;
  v_won boolean;
  -- Клан (09): сколько монет клан получил за неделю, для доли в общак.
  v_chest_pool int;
  v_race_pool int;
  v_share int;
  -- 24.11.2026 (Э1): поймал ли участник рыбу за неделю; его монеты битвы.
  v_caught boolean;
  v_member_race int;
begin
  select count(*) into v_clans from public.clans c
  where c.city = p_city and c.disbanded_at is null and c.created_at < v_ws + interval '7 days'
    and not public._clan_race_voided(c.id, v_ws) and public._clan_in_race(c.id, v_ws);

  for r in
    select x.*,
      case when x.voided or not x.in_race then null
           else row_number() over (partition by (x.voided or not x.in_race) order by x.finished_at nulls last, (x.meters::numeric / x.finish) desc, x.trophies desc, x.id)
      end as place
    from (
      select c.id, c.name, c.trophies, s.meters, s.finish, s.finished_at, public._clan_race_voided(c.id, v_ws) as voided,
        public._clan_in_race(c.id, v_ws) as in_race
      from public.clans c
      cross join lateral public._clan_race_state(c.id, v_ws) s
      where c.city = p_city and c.disbanded_at is null and c.created_at < v_ws + interval '7 days'
    ) x
  loop
    if exists (select 1 from public.clan_weeks w where w.clan_id = r.id and w.week_start = v_ws and w.settled_at is not null) then
      continue;
    end if;

    select count(*) into v_members from public.clan_members cm where cm.clan_id = r.id and cm.left_at is null;
    v_chest_pool := 0;
    v_race_pool := 0;
    select coalesce(sum(e.points), 0) into v_points from public._clan_week_events(r.id, v_ws) e;
    v_tier := public._chest_tier(v_points, v_members);
    v_chest_coins := case v_tier when 1 then 20 when 2 then 45 when 3 then 80 when 4 then 120 when 5 then 170 else 0 end;
    v_won := not r.voided and r.in_race and v_clans >= 2 and r.place = 1;
    if r.voided or not r.in_race then
      v_race_coins := 0;
      v_trophies := 0;
      v_xp := v_tier * 15;
    else
      v_race_coins := (case when r.finished_at is not null then 80 else 0 end)
        + (case when v_clans >= 2 then case r.place when 1 then 120 when 2 then 60 when 3 then 30 else 0 end else 0 end);
      v_trophies := (case when r.finished_at is not null then 10 else 0 end)
        + (case when v_clans >= 2 then case r.place when 1 then 30 when 2 then 15 when 3 then 5 else 0 end else 0 end);
      v_xp := v_tier * 15 + (case when r.finished_at is not null then 40 else 0 end)
        + (case when v_clans >= 2 then case r.place when 1 then 30 when 2 then 20 when 3 then 10 else 0 end else 0 end);
    end if;

    for m in
      select cm.user_id,
        coalesce((select sum(e.points) from public._clan_week_events(r.id, v_ws) e where e.user_id = cm.user_id), 0) as pts,
        coalesce((select sum(e.meters) from public._clan_war_events(r.id, v_ws) e where e.user_id = cm.user_id), 0) as mtr
      from public.clan_members cm where cm.clan_id = r.id and cm.left_at is null
    loop
      v_mult := public.coin_multiplier(m.user_id);
      v_caught := exists (select 1 from public.catches c where c.user_id = m.user_id and c.caught_at >= v_ws and c.caught_at < v_ws + interval '7 days');
      v_member_race := case when v_caught then v_race_coins else 0 end;
      if v_chest_coins > 0 and m.pts > 0 and v_caught then
        update public.profiles set coins = coins + v_chest_coins * v_mult where id = m.user_id;
        insert into public.coin_transactions (user_id, amount, reason, label)
        values (m.user_id, v_chest_coins * v_mult, 'clan_chest', 'Сундук клана «' || r.name || '»');
        perform public._clan_notify(m.user_id, 'clan_chest_reward', null, r.id, jsonb_build_object('tier', v_tier, 'coins', v_chest_coins * v_mult));
        v_chest_pool := v_chest_pool + v_chest_coins;
      end if;
      if m.mtr >= 10 and not r.voided and r.in_race then
        if v_member_race > 0 then
          update public.profiles set coins = coins + v_member_race * v_mult where id = m.user_id;
          insert into public.coin_transactions (user_id, amount, reason, label)
          values (m.user_id, v_member_race * v_mult, 'clan_race', 'Битва кланов: ' || r.place || '-е место');
          v_race_pool := v_race_pool + v_member_race;
        end if;
        perform public._clan_notify(m.user_id, 'clan_race_result', null, r.id,
          jsonb_build_object('place', r.place, 'finished', r.finished_at is not null, 'coins', v_member_race * v_mult, 'trophies', v_trophies, 'no_catch', not v_caught));
        if v_won then
          insert into public.user_awards (user_id, kind, title, subtitle, description, period_key)
          values (m.user_id, 'clan_race_winner', 'Победитель битвы кланов', 'Клан «' || r.name || '»',
            'Клан «' || r.name || '» победил в битве кланов недели '
              || to_char(v_ws at time zone v_tz, 'DD.MM') || '–' || to_char((v_ws + interval '6 days') at time zone v_tz, 'DD.MM') || '.',
            to_char(v_ws at time zone v_tz, 'YYYY-MM-DD'))
          on conflict (user_id, kind, period_key) where period_key is not null do nothing;
        end if;
      end if;
    end loop;

    if public._clan_econ_on(r.id) then
      select e.chest_share into v_share from public.clan_economy e where e.id = 1;
      if floor(v_chest_pool * v_share / 100.0) >= 1 then
        perform public._clan_treasury_add(r.id, floor(v_chest_pool * v_share / 100.0)::int, 'chest_share', null, 'Сундук недели');
      end if;
      if floor(v_race_pool * v_share / 100.0) >= 1 then
        perform public._clan_treasury_add(r.id, floor(v_race_pool * v_share / 100.0)::int, 'race_share', null, 'Битва кланов недели');
      end if;
    end if;
    update public.clans set xp = xp + v_xp, trophies = greatest(0, trophies + v_trophies) where id = r.id;
    insert into public.clan_weeks (clan_id, week_start, chest_points, chest_tier, race_meters, race_finish, race_finished_at, race_place, race_coins, race_trophies, race_won, settled_at)
    values (r.id, v_ws, v_points, v_tier, r.meters, r.finish, r.finished_at, r.place, v_race_coins, v_trophies, v_won, now())
    on conflict (clan_id, week_start) do update set
      chest_points = excluded.chest_points, chest_tier = excluded.chest_tier, race_meters = excluded.race_meters,
      race_finish = excluded.race_finish, race_finished_at = excluded.race_finished_at, race_place = excluded.race_place,
      race_coins = excluded.race_coins, race_trophies = excluded.race_trophies, race_won = excluded.race_won, settled_at = now();
    insert into public.clan_events (clan_id, kind, payload)
    values (r.id, 'week_result', jsonb_build_object('place', r.place, 'tier', v_tier, 'trophies', v_trophies, 'xp', v_xp,
      'finished', r.finished_at is not null, 'voided', r.voided, 'won', v_won, 'in_race', r.in_race));
  end loop;
end;
$function$;

$x6$;
  same := (pg_get_viewdef('public.territories_with_stats'::regclass, true) = o_view)::text || '/'
       || (pg_get_functiondef('public._clan_quest_ensure'::regproc) = o_ens)::text || '/'
       || (pg_get_functiondef('public.clan_quest_claim'::regproc) = o_claim)::text || '/'
       || (pg_get_functiondef('public._settle_clan_week_at'::regproc) = o_settle)::text;

  raise exception 'ПРОГОН (всё откатано): 01 M4083 защита % → %, изменилось секторов % [%], view % мс → % мс | 02 цель метров Fish-hook % → %, награда метры % / сектора % | 03 сундук % ; битва % | откаты совпали с исходными: %',
    def_before, def_after, changed, changed_ids, round(ms_before), round(ms_after), tgt_before, tgt_after, reward, reward_sectors, chest, race, same;
end $dry$;

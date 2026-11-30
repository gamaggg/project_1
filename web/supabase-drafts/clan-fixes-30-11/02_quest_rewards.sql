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
set local lock_timeout = '3s';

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

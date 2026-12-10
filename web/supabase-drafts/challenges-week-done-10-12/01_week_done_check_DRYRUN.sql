do $dry$
declare
  r text := '';
  u uuid := 'eb34bf9e-090f-4942-a7e7-85db5cd43048';
  wk timestamptz := '2026-12-06 20:00:00+00';
  id0 bigint := (select max(id) from public.notifications);
  n_done int; n_week int; v_coins int; v_mult int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  select public.coin_multiplier(u) into v_mult;

  -- 0) СТАРАЯ функция: «Коллекционер вод» засчитывается, открыт город по московскому времени
  begin
    update user_challenges set target = 0 where user_id = u and week_start = wk and challenge_id = 'kollekcioner_vod';
    perform * from sync_my_challenges('moscow', 'Europe/Moscow');
    select count(*) filter (where kind = 'challenge_completed'), count(*) filter (where kind = 'challenges_week_done')
      into n_done, n_week from notifications where user_id = u and id > id0;
    raise exception 'old:%:%', n_done, n_week;
  exception when others then
    r := r || '0) старая, Москва, 1 из 2 открытых засчитан: «выполнен челлендж» ' || split_part(sqlerrm, ':', 2) || ', «все выполнены» ' || split_part(sqlerrm, ':', 3);
  end;

  execute $m$CREATE OR REPLACE FUNCTION public.sync_my_challenges(p_city text, p_timezone text)
 RETURNS TABLE(id bigint, challenge_id text, name text, description text, tier text, coin_reward integer, target integer, progress integer, completed_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_prefix text := public._city_prefix(p_city);
  v_week_start timestamptz;
  v_row record;
  v_row_city text;
  v_progress int;
  v_payout int;
  v_credited int;
  v_soft_id text;
  v_light_id text;
  v_third_tier text;
  v_third_id text;
  v_any_completed boolean := false;
  v_done_week timestamptz;
  v_done_city text;
  v_week_coins int;
  v_ny boolean;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  v_week_start := date_trunc('week', now() at time zone p_timezone) at time zone p_timezone;
  v_ny := public._ny_on(v_uid);

  for v_row in
    select uc.id as row_id, uc.week_start, uc.target, uc.coin_reward, uc.city, c.metric, c.params, c.name as challenge_name
    from public.user_challenges uc
    join public.challenges c on c.id = uc.challenge_id
    where uc.user_id = v_uid and uc.settled = false
  loop
    v_row_city := coalesce(v_row.city,
      case when (floor(extract(epoch from v_row.week_start) / 3600)::bigint % 24) = 21 then 'moscow' else 'batumi' end);
    v_progress := public.compute_challenge_progress(
      v_uid, v_row.metric, v_row.params, v_row.week_start, v_row.week_start + interval '7 days',
      public._city_prefix(v_row_city), public._city_tz(v_row_city)
    );

    if v_progress >= v_row.target then
      update public.user_challenges uc set settled = true, completed_at = now() where uc.id = v_row.row_id and uc.settled = false;
      if found then
        v_credited := v_row.coin_reward * public.coin_multiplier(v_uid);
        update public.profiles p set coins = p.coins + v_credited where p.id = v_uid;
        insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, v_credited, 'challenge_reward', v_row.challenge_name);
        insert into public.notifications (user_id, kind, payload)
          values (v_uid, 'challenge_completed', jsonb_build_object('title', v_row.challenge_name, 'coins', v_credited));
        v_any_completed := true;
        v_done_week := v_row.week_start;
        v_done_city := v_row.city;
      end if;
    elsif v_row.week_start + interval '7 days' <= now() then
      update public.user_challenges uc set settled = true where uc.id = v_row.row_id and uc.settled = false;
      if found then
        v_payout := floor(v_progress::numeric / v_row.target * v_row.coin_reward);
        if v_payout > 0 then
          v_credited := v_payout * public.coin_multiplier(v_uid);
          update public.profiles p set coins = p.coins + v_credited where p.id = v_uid;
          insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, v_credited, 'challenge_reward', v_row.challenge_name || ' (частично)');
        end if;
      end if;
    end if;
  end loop;

  -- «Все челленджи недели выполнены»: проверяем неделю и город того челленджа,
  -- что засчитан сейчас, а не неделю по часовому поясу открытого города
  -- (иначе при другом поясе строк не находилось и уведомление уходило зря, с 0 монет).
  if v_any_completed
    and exists (
      select 1 from public.user_challenges uc4
      where uc4.user_id = v_uid and uc4.week_start = v_done_week and uc4.city is not distinct from v_done_city
    )
    and not exists (
      select 1 from public.user_challenges uc4
      where uc4.user_id = v_uid and uc4.week_start = v_done_week and uc4.city is not distinct from v_done_city
        and uc4.completed_at is null
    ) then
    select coalesce(sum(uc5.coin_reward), 0) * public.coin_multiplier(v_uid) into v_week_coins
    from public.user_challenges uc5
    where uc5.user_id = v_uid and uc5.week_start = v_done_week and uc5.city is not distinct from v_done_city;

    insert into public.notifications (user_id, kind, payload)
      values (v_uid, 'challenges_week_done', jsonb_build_object('coins', v_week_coins));
  end if;

  if not exists (select 1 from public.user_challenges uc2 where uc2.user_id = v_uid and uc2.week_start <= now() and uc2.week_start + interval '7 days' > now()) then
    select ch.id into v_soft_id from public.challenges ch
    where ch.tier = 'soft' and ch.season is null and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
      and ch.id not in (
        select uc3.challenge_id from public.user_challenges uc3
        where uc3.user_id = v_uid and uc3.week_start >= v_week_start - interval '14 days'
      )
    order by random() limit 1;
    if v_soft_id is null then
      select ch.id into v_soft_id from public.challenges ch
      where ch.tier = 'soft' and ch.season is null and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
      order by random() limit 1;
    end if;

    if v_ny then
      select ch.id into v_light_id from public.challenges ch
      where ch.tier = 'light' and ch.season = 'ny' and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
        and ch.id not in (
          select uc3.challenge_id from public.user_challenges uc3
          where uc3.user_id = v_uid and uc3.week_start >= v_week_start - interval '14 days'
        )
      order by random() limit 1;
    end if;
    if v_light_id is null then
      select ch.id into v_light_id from public.challenges ch
      where ch.tier = 'light' and ch.season is null and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
        and ch.id not in (
          select uc3.challenge_id from public.user_challenges uc3
          where uc3.user_id = v_uid and uc3.week_start >= v_week_start - interval '14 days'
        )
      order by random() limit 1;
    end if;
    if v_light_id is null then
      select ch.id into v_light_id from public.challenges ch
      where ch.tier = 'light' and ch.season is null and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
      order by random() limit 1;
    end if;

    v_third_tier := case when random() < 0.5 then 'medium' else 'hard' end;
    select ch.id into v_third_id from public.challenges ch
    where ch.tier = v_third_tier and ch.season is null and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
      and ch.id not in (
        select uc3.challenge_id from public.user_challenges uc3
        where uc3.user_id = v_uid and uc3.week_start >= v_week_start - interval '14 days'
      )
    order by random() limit 1;
    if v_third_id is null then
      select ch.id into v_third_id from public.challenges ch
      where ch.tier = v_third_tier and ch.season is null and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
      order by random() limit 1;
    end if;

    insert into public.user_challenges (user_id, week_start, challenge_id, target, coin_reward, city)
    select v_uid, v_week_start, ch.id,
      case when ch.metric = 'territory_kind_variety' then
        (select count(distinct t2.kind) from public.territories t2 where t2.id like v_prefix || '%' and t2.is_deleted = false)
      else ch.target end,
      ch.coin_reward, p_city
    from public.challenges ch
    where ch.id in (v_soft_id, v_light_id, v_third_id);
  end if;

  return query
  select uc.id, uc.challenge_id, c.name, c.description, c.tier, uc.coin_reward, uc.target,
    least(public.compute_challenge_progress(v_uid, c.metric, c.params, uc.week_start, uc.week_start + interval '7 days', v_prefix, p_timezone), uc.target),
    uc.completed_at
  from public.user_challenges uc
  join public.challenges c on c.id = uc.challenge_id
  where uc.user_id = v_uid and uc.week_start = v_week_start and (uc.city = p_city or uc.city is null)
  order by array_position(array['soft','light','medium','hard'], c.tier);
end;
$function$$m$;

  -- 1) НОВАЯ, тот же случай
  update user_challenges set target = 0 where user_id = u and week_start = wk and challenge_id = 'kollekcioner_vod';
  perform * from sync_my_challenges('moscow', 'Europe/Moscow');
  select count(*) filter (where kind = 'challenge_completed'), count(*) filter (where kind = 'challenges_week_done')
    into n_done, n_week from notifications where user_id = u and id > id0;
  r := r || E'\n1) новая, Москва, 1 из 2 открытых засчитан: «выполнен челлендж» ' || n_done || ', «все выполнены» ' || n_week;

  -- 2) НОВАЯ, засчитывается последний открытый — теперь все три выполнены
  update user_challenges set target = 0 where user_id = u and week_start = wk and challenge_id = 'ny_novogodnyaya_noch';
  perform * from sync_my_challenges('moscow', 'Europe/Moscow');
  select count(*) filter (where kind = 'challenge_completed'), count(*) filter (where kind = 'challenges_week_done'),
         max((payload->>'coins')::int) filter (where kind = 'challenges_week_done')
    into n_done, n_week, v_coins from notifications where user_id = u and id > id0;
  r := r || E'\n2) новая, последний засчитан: «выполнен челлендж» ' || n_done || ', «все выполнены» ' || n_week
    || ', монет в нём ' || coalesce(v_coins, -1) || ' (ждём ' || (60 + 55 + 10) * v_mult || ')';

  -- 3) повторный вызов ничего не шлёт
  perform * from sync_my_challenges('batumi', 'Asia/Tbilisi');
  select count(*) filter (where kind = 'challenges_week_done') into n_week from notifications where user_id = u and id > id0;
  r := r || E'\n3) повторный вызов (Батуми): «все выполнены» всего ' || n_week;

  r := r || E'\n4) права: authenticated ' || has_function_privilege('authenticated', 'public.sync_my_challenges(text,text)', 'execute')
    || ', anon ' || has_function_privilege('anon', 'public.sync_my_challenges(text,text)', 'execute');

  raise exception E'ПРОГОН (всё откатано):\n%', r;
end
$dry$;

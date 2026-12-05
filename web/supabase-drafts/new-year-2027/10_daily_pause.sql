-- Новогодняя пауза ежедневной награды (ЧЕРНОВИК 05.12.2026, применять только после «применяй»).
-- Пока идёт адвент-календарь (с выпуска Нового года по 31.12 по дате города игрока), вместо ежедневной награды
-- игрок открывает дверцу календаря. Ежедневная награда не удаляется: с 1 января она возвращается сама,
-- серия продолжается с того дня, где игрок остановился (дни паузы её не рвут).
-- Что меняется:
--   _ny_daily_paused(uid)        — новый признак паузы;
--   _daily_reward_state          — дни паузы не рвут серию (заморозка);
--   claim_daily_reward           — во время паузы 'DAILY:paused';
--   get_daily_reward_state       — + 'paused';
--   get_ny_advent                — с 1 января (город игрока) календаря нет: пусто;
--   _first_steps_state           — шаг «ежедневная награда» засчитывает и дверца календаря;
--   _challenge_progress_new      — челлендж «Ежедневник» (daily_reward_days) считает и дни с дверцей;
--   remind_daily_rewards         — во время паузы вместо «серия ждёт» в 19:00 «дверца ждёт» (ny_advent_reminder);
--   queue_telegram_notification  — ny_advent_reminder уходит в бота.
-- Откат: 10_daily_pause_ROLLBACK.sql. Пробный прогон: 11_DRYRUN_daily_pause.sql.

create or replace function public._ny_daily_paused(p_uid uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select public._ny_on(p_uid)
     and (now() at time zone public._city_tz(public._profile_city(p_uid)))::date <= date '2026-12-31'
$function$;
revoke all on function public._ny_daily_paused(uuid) from public, anon, authenticated;

create or replace function public._daily_reward_state(p_uid uuid)
 returns table(today date, claimed_today boolean, streak_day integer, broken boolean, next_reset timestamp with time zone)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with tz as (
    select public._city_tz(public._profile_city(p_uid)) as tz
  ), last as (
    select r.day, r.streak_day from public.daily_rewards r where r.user_id = p_uid order by r.day desc limit 1
  ), t as (
    select greatest((now() at time zone tz.tz)::date, coalesce((select day from last), '-infinity'::date)) as today, tz.tz from tz
  ), fz as (
    -- Новогодняя пауза (10_daily_pause.sql): дни с выпуска Нового года по 31.12 серию не рвут.
    select coalesce((select (f.released_at at time zone t.tz)::date from public.feature_release f
                      where f.key = 'new_year' and f.released and f.released_at is not null), t.today) as from_day
    from t
  ), k as (
    select coalesce((select day from last) = t.today - 1
                    or ((select day from last) < t.today
                        and (select day from last) + 1 >= fz.from_day
                        and t.today - 1 <= date '2026-12-31'), false) as cont
    from t, fz
  )
  select
    t.today,
    coalesce((select day from last) = t.today, false),
    case
      when (select day from last) = t.today then (select streak_day from last)
      when k.cont then (select streak_day from last) % 10 + 1
      else 1
    end,
    coalesce((select day from last) < t.today - 1 and not k.cont, false),
    ((t.today + 1)::timestamp at time zone t.tz)
  from t, k;
$function$;

create or replace function public.claim_daily_reward()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v record;
  v_coins int;
  v_balance int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if public._ny_daily_paused(v_uid) then
    raise exception 'DAILY:paused';
  end if;
  perform 1 from public.profiles where id = v_uid for update;
  select * into v from public._daily_reward_state(v_uid);
  if v.claimed_today then
    raise exception 'DAILY:already_claimed';
  end if;
  v_coins := (public._daily_reward_amounts())[v.streak_day];
  insert into public.daily_rewards (user_id, day, streak_day, coins) values (v_uid, v.today, v.streak_day, v_coins);
  update public.profiles set coins = coins + v_coins where id = v_uid returning coins into v_balance;
  insert into public.coin_transactions (user_id, amount, reason, label)
  values (v_uid, v_coins, 'daily_reward', 'Ежедневная награда · день ' || v.streak_day);
  return jsonb_build_object('day', v.streak_day, 'coins', v_coins, 'balance', v_balance);
end;
$function$;

create or replace function public.get_daily_reward_state()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v record;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  select * into v from public._daily_reward_state(v_uid);
  return jsonb_build_object(
    'claimed_today', v.claimed_today,
    'day', v.streak_day,
    'broken', v.broken,
    'amounts', to_jsonb(public._daily_reward_amounts()),
    'next_reset', v.next_reset,
    'paused', public._ny_daily_paused(v_uid)
  );
end;
$function$;

create or replace function public.get_ny_advent()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_start date;
  v_today int;
  v_first int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if not public._ny_on(v_uid) then
    return '{}'::jsonb;
  end if;
  select a.start_date, a.today into v_start, v_today from public._ny_advent_today(v_uid) a;
  -- С 1 января календаря нет (10_daily_pause.sql): «Мой год», скидки и коллекция остаются до _ny_end().
  if v_today > 27 then
    return '{}'::jsonb;
  end if;
  v_first := public._ny_advent_first(v_uid);
  return jsonb_build_object(
    'start_date', v_start,
    'first', v_first,
    'today', case when v_today < 1 then null else least(v_today, 28) end,
    'days', (select jsonb_agg(jsonb_build_object('day', d, 'date', v_start + (d - 1), 'claimed', c.day is not null, 'got', c.kind, 'amount', c.amount) order by d)
               from generate_series(v_first, 27) d
               left join public.ny_advent_claims c on c.user_id = v_uid and c.day = d));
end;
$function$;

create or replace function public._first_steps_state(p_uid uuid)
 returns jsonb
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select jsonb_build_object(
    'eligible', coalesce((select f.eligible from public.first_steps f where f.user_id = p_uid), true),
    'claimed', (select f.claimed_at from public.first_steps f where f.user_id = p_uid) is not null,
    'reward', 100,
    -- Задание новичка: до какого момента первый улов даёт ×3 и щит; null — задания уже нет.
    'newbie_until', (select p.created_at + interval '7 days' from public.profiles p
                     where p.id = p_uid and p.created_at + interval '7 days' > now()
                       and not exists (select 1 from public.catches c where c.user_id = p_uid)),
    -- «Забери Казну» убран 09.11.2026 вместе с личной Казной.
    'steps', jsonb_build_object(
      'catch', exists (select 1 from public.catches c where c.user_id = p_uid),
      -- Новогодняя пауза (10_daily_pause.sql): дверца календаря тоже засчитывает шаг.
      'daily', exists (select 1 from public.daily_rewards d where d.user_id = p_uid)
               or exists (select 1 from public.ny_advent_claims a where a.user_id = p_uid),
      'fortify', exists (select 1 from public.catches c where c.user_id = p_uid group by c.territory_id having count(*) >= 2),
      'challenge', exists (select 1 from public.user_challenges u where u.user_id = p_uid and u.completed_at is not null),
      'clan', exists (select 1 from public.clan_members m where m.user_id = p_uid)
    )
  );
$function$;

-- Челлендж «Ежедневник»: точечная замена куска (функция большая; определение берётся из базы, DEFAULT и права не трогаются).
do $do$
declare
  d text := pg_get_functiondef('public._challenge_progress_new'::regproc);
  o text := $o$    select count(distinct day) into v_result from public.daily_rewards
    where user_id = p_user_id and claimed_at >= p_week_start and claimed_at < p_week_end;$o$;
  n text := $n$    select count(distinct x.d) into v_result from (
      select day as d from public.daily_rewards
      where user_id = p_user_id and claimed_at >= p_week_start and claimed_at < p_week_end
      union
      -- Новогодняя пауза (10_daily_pause.sql): день засчитывает и дверца календаря (дверца N = 4 + N декабря).
      select date '2026-12-04' + day from public.ny_advent_claims
      where user_id = p_user_id and claimed_at >= p_week_start and claimed_at < p_week_end
    ) x;$n$;
begin
  if position(o in d) = 0 then
    raise exception '_challenge_progress_new: daily_reward_days fragment not found';
  end if;
  execute replace(d, o, n);
end
$do$;

create or replace function public.remind_daily_rewards()
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_n int;
  v_m int;
begin
  insert into public.notifications (user_id, kind, payload)
  select p.id, 'daily_reward_reminder',
         jsonb_build_object('day', last.streak_day % 10 + 1, 'coins', (public._daily_reward_amounts())[last.streak_day % 10 + 1])
  from public.profiles p
  cross join lateral (select r.day, r.streak_day from public.daily_rewards r where r.user_id = p.id order by r.day desc limit 1) last
  where not coalesce(p.is_blocked, false)
    and extract(hour from now() at time zone public._city_tz(p.city)) = 19
    and last.day = (now() at time zone public._city_tz(p.city))::date - 1
    and last.streak_day >= 3
    and not public._ny_daily_paused(p.id)
    and not exists (select 1 from public.notifications n
                    where n.user_id = p.id and n.kind = 'daily_reward_reminder' and n.created_at > now() - interval '20 hours');
  get diagnostics v_n = row_count;

  -- Новогодняя пауза (10_daily_pause.sql): тем же игрокам (вчера открыл дверцу или вчера забрал награду при серии
  -- от 3 дней) в 19:00 «дверца ждёт», если сегодняшняя ещё закрыта.
  insert into public.notifications (user_id, kind, payload)
  select p.id, 'ny_advent_reminder', jsonb_build_object('day', a.today)
  from public.profiles p
  cross join lateral public._ny_advent_today(p.id) a
  where not coalesce(p.is_blocked, false)
    and extract(hour from now() at time zone public._city_tz(p.city)) = 19
    and a.today between 1 and 27
    and public._ny_daily_paused(p.id)
    and (exists (select 1 from public.ny_advent_claims c where c.user_id = p.id and c.day = a.today - 1)
         or exists (select 1 from public.daily_rewards r
                     where r.user_id = p.id and r.day = (now() at time zone public._city_tz(p.city))::date - 1 and r.streak_day >= 3))
    and not exists (select 1 from public.ny_advent_claims c where c.user_id = p.id and c.day = a.today)
    and not exists (select 1 from public.notifications n
                    where n.user_id = p.id and n.kind = 'ny_advent_reminder' and n.created_at > now() - interval '20 hours');
  get diagnostics v_m = row_count;
  return v_n + v_m;
end;
$function$;

-- Бот: ny_advent_reminder в список видов, которые уходят в Telegram.
do $do$
declare
  d text := pg_get_functiondef('public.queue_telegram_notification'::regproc);
  o text := $o$'ny_greeting') then$o$;
begin
  if position(o in d) = 0 then
    raise exception 'queue_telegram_notification: kind list end not found';
  end if;
  execute replace(d, o, $n$'ny_greeting', 'ny_advent_reminder') then$n$);
end
$do$;

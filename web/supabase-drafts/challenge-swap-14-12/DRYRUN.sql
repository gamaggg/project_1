do $dry$
declare u uuid; s_id bigint; s_old text; r text := ''; c0 int; c1 int; nid text; ntier text; nseason text; err text;
begin
  execute $m$create or replace function public.swap_challenge(p_user_challenge_id bigint, p_city text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_prefix text := public._city_prefix(p_city);
  v_price int;
  v_buff_name text;
  v_week_start timestamptz;
  v_tier text;
  v_current_challenge_id text;
  v_new_id text;
  v_season text;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  select price, name into v_price, v_buff_name from public.buffs where id = 'challenge_swap';

  select uc.week_start, c.tier, uc.challenge_id, c.season
  into v_week_start, v_tier, v_current_challenge_id, v_season
  from public.user_challenges uc
  join public.challenges c on c.id = uc.challenge_id
  where uc.id = p_user_challenge_id and uc.user_id = v_uid and uc.settled = false and uc.completed_at is null;
  if not found then raise exception 'not swappable'; end if;

  insert into public.user_challenge_weeks (user_id, week_start) values (v_uid, v_week_start) on conflict do nothing;

  update public.profiles set coins = coins - v_price where id = v_uid and coins >= v_price;
  if not found then raise exception 'not enough coins'; end if;

  select ch.id into v_new_id from public.challenges ch
  where ch.tier = v_tier and ch.season is not distinct from v_season and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
    and ch.id <> v_current_challenge_id
    and ch.id not in (
      select uc2.challenge_id from public.user_challenges uc2
      where uc2.user_id = v_uid and uc2.week_start >= v_week_start - interval '14 days'
    )
  order by random() limit 1;
  if v_new_id is null then
    select ch.id into v_new_id from public.challenges ch
    where ch.tier = v_tier and ch.season is not distinct from v_season and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city) and ch.id <> v_current_challenge_id
    order by random() limit 1;
  end if;
  if v_new_id is null then raise exception 'no alternative challenge available'; end if;

  update public.user_challenges uc set
    challenge_id = v_new_id,
    completed_at = null,
    target = case when (select metric from public.challenges where id = v_new_id) = 'territory_kind_variety' then
      (select count(distinct kind) from public.territories where substring(id, '^[A-Z]+') = v_prefix and is_deleted = false)
    else (select target from public.challenges where id = v_new_id) end,
    coin_reward = (select coin_reward from public.challenges where id = v_new_id)
  where uc.id = p_user_challenge_id;

  update public.user_challenge_weeks set swap_used = true where user_id = v_uid and week_start = v_week_start;
  insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, -v_price, 'swap_challenge', v_buff_name);
end;
$function$$m$;
  -- 1) a New Year light challenge -> another New Year light one
  select uc.user_id, uc.challenge_id into u, s_old from public.user_challenges uc where uc.id = 3747;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u::text, true);
  select coins into c0 from public.profiles where id = u;
  perform public.swap_challenge(3747, 'batumi');
  select coins into c1 from public.profiles where id = u;
  select uc.challenge_id, c.tier, c.season into nid, ntier, nseason from public.user_challenges uc join public.challenges c on c.id = uc.challenge_id where uc.id = 3747;
  r := r || format('ny: %s -> %s (%s, %s), coins %s', s_old, nid, ntier, coalesce(nseason, '-'), c1 - c0);
  -- 2) a soft (regular) one of some player this week
  select uc.id, uc.user_id, uc.challenge_id into s_id, u, s_old from public.user_challenges uc join public.challenges c on c.id = uc.challenge_id
   where not uc.settled and uc.completed_at is null and c.tier = 'soft' and uc.week_start <= now() and uc.week_start + interval '7 days' > now() limit 1;
  if s_id is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', u::text, true);
    update public.profiles set coins = greatest(coins, 100) where id = u;
    perform public.swap_challenge(s_id, (select city from public.user_challenges where id = s_id));
    select uc.challenge_id, c.tier, c.season into nid, ntier, nseason from public.user_challenges uc join public.challenges c on c.id = uc.challenge_id where uc.id = s_id;
    r := r || format(' | soft: %s -> %s (%s, %s)', s_old, nid, ntier, coalesce(nseason, '-'));
  end if;
  -- 3) a completed one is refused
  select uc.id, uc.user_id into s_id, u from public.user_challenges uc where not uc.settled and uc.completed_at is not null limit 1;
  if s_id is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', u::text, true);
    begin
      perform public.swap_challenge(s_id, 'batumi'); err := 'NOT refused';
    exception when others then err := sqlerrm; end;
    r := r || ' | completed: ' || err;
  end if;
  raise exception 'DRYRUN SWAP OK (откат): % | anon=% auth=%', r,
    has_function_privilege('anon', 'public.swap_challenge(bigint,text)', 'execute'),
    has_function_privilege('authenticated', 'public.swap_challenge(bigint,text)', 'execute');
end $dry$;

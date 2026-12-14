-- Rollback of 01: swap_challenge as it was on 14.12.2026 (medium/hard only).
create or replace function public.swap_challenge(p_user_challenge_id bigint, p_city text)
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
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  select price, name into v_price, v_buff_name from public.buffs where id = 'challenge_swap';

  select uc.week_start, c.tier, uc.challenge_id
  into v_week_start, v_tier, v_current_challenge_id
  from public.user_challenges uc
  join public.challenges c on c.id = uc.challenge_id
  where uc.id = p_user_challenge_id and uc.user_id = v_uid and uc.settled = false;
  if not found then raise exception 'not swappable'; end if;

  if v_tier not in ('medium', 'hard') then
    raise exception 'only medium/hard challenges can be swapped';
  end if;

  insert into public.user_challenge_weeks (user_id, week_start) values (v_uid, v_week_start) on conflict do nothing;

  update public.profiles set coins = coins - v_price where id = v_uid and coins >= v_price;
  if not found then raise exception 'not enough coins'; end if;

  select ch.id into v_new_id from public.challenges ch
  where ch.tier = v_tier and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
    and ch.id <> v_current_challenge_id
    and ch.id not in (
      select uc2.challenge_id from public.user_challenges uc2
      where uc2.user_id = v_uid and uc2.week_start >= v_week_start - interval '14 days'
    )
  order by random() limit 1;
  if v_new_id is null then
    select ch.id into v_new_id from public.challenges ch
    where ch.tier = v_tier and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city) and ch.id <> v_current_challenge_id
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
$function$;

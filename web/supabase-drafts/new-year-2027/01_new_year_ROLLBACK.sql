-- Откат 01_new_year.sql (Новый год, 04.12.2026). ЧЕРНОВИК: выполнять только если 01 применён и его нужно снять.
-- Функции возвращаются к живым определениям на 04.12.2026 (тела сверены прогоном 03_DRYRUN.sql по md5).
-- Купленные новогодние вещи остаются у игроков: строки магазина не удаляются, а снимаются с продажи.
-- Праздничные задания из базы не удаляются (на них ссылаются недели игроков): sync_my_challenges возвращается к живой
-- версии с одним отличием — фильтром «ch.season is null», чтобы праздничные больше не выпадали. Колонка season остаётся.


create or replace function public.buy_shop_item(p_item_id text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_price int;
  v_name text;
  v_purchasable boolean;
  v_released boolean;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select price, name, purchasable, released into v_price, v_name, v_purchasable, v_released from public.shop_items where id = p_item_id;
  if v_price is null or (not v_released and not public._me_super_admin()) then
    raise exception 'unknown item';
  end if;
  if not v_purchasable then
    raise exception 'not for sale';
  end if;

  if exists (select 1 from public.user_inventory where user_id = v_uid and item_id = p_item_id) then
    raise exception 'already owned';
  end if;

  update public.profiles set coins = coins - v_price
  where id = v_uid and coins >= v_price;
  if not found then
    raise exception 'not enough coins';
  end if;

  insert into public.user_inventory (user_id, item_id) values (v_uid, p_item_id);
  insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, -v_price, 'buy_item', v_name);
end;
$function$;

create or replace function public.open_secret_box()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_price int := public._secret_box_price();
  v_super boolean;
  v_coins int;
  v_free boolean;
  v_cost int;
  v_tier int;
  v_item text;
  v_name text;
  v_item_price int;
  v_dup boolean;
  v_refund int := 0;
  v_prize_coins int := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  -- Строка профиля под замком: два нажатия подряд открывают два бокса по очереди, а не вперемешку.
  select p.coins, coalesce(p.is_super_admin, false) into v_coins, v_super from public.profiles p
   where p.id = v_uid and not coalesce(p.is_blocked, false) for update;
  if not found then
    raise exception 'account blocked';
  end if;
  if not public._secret_box_open_for(v_uid) then
    raise exception 'BOX_CLOSED';
  end if;
  -- 25.11.2026: бесплатное открытие из слотов (3 сундука) тратится первым.
  update public.secret_box_free set opens = opens - 1 where user_id = v_uid and opens > 0;
  v_free := found;
  v_cost := case when v_free then 0 else v_price end;
  if v_coins < v_cost then
    raise exception 'not enough coins';
  end if;

  v_tier := public._secret_box_roll();
  -- 25.11.2026: каждый четвёртый приз в группе — монеты.
  if random() < 0.25 then
    v_prize_coins := public._secret_box_coin_prize(v_tier);
    update public.profiles set coins = coins - v_cost + v_prize_coins where id = v_uid;
    insert into public.secret_box_opens (user_id, item_id, tier, price, refund, coins) values (v_uid, null, v_tier, v_cost, 0, v_prize_coins);
    if v_cost > 0 then
      insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, -v_cost, 'secret_box', 'Секретный бокс: монеты');
    end if;
    insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, v_prize_coins, 'secret_box_coins', 'Секретный бокс: монеты');
    return jsonb_build_object('item_id', null, 'tier', v_tier, 'name', null, 'duplicate', false, 'refund', 0, 'coins', v_prize_coins, 'free', v_free);
  end if;

  select s.id, s.name, s.price into v_item, v_name, v_item_price from public.shop_items s
   where s.purchasable and s.price > 0 and (s.released or v_super) and public._secret_box_tier(s.price) = v_tier
   order by random() limit 1;
  if v_item is null then
    -- В группе нет ни одной вещи (каталог поменяли): любая вещь магазина.
    select s.id, s.name, s.price into v_item, v_name, v_item_price from public.shop_items s
     where s.purchasable and s.price > 0 and (s.released or v_super)
     order by random() limit 1;
    if v_item is null then
      raise exception 'BOX_EMPTY';
    end if;
    v_tier := public._secret_box_tier(v_item_price);
  end if;

  v_dup := exists (select 1 from public.user_inventory i where i.user_id = v_uid and i.item_id = v_item);
  if v_dup then
    v_refund := (v_item_price / 20) * 10;
  end if;

  update public.profiles set coins = coins - v_cost + v_refund where id = v_uid;
  insert into public.secret_box_opens (user_id, item_id, tier, price, refund) values (v_uid, v_item, v_tier, v_cost, v_refund);
  if v_cost > 0 then
    insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, -v_cost, 'secret_box', 'Секретный бокс: ' || v_name);
  end if;
  if v_dup then
    insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, v_refund, 'secret_box_refund', 'Секретный бокс: повтор ' || v_name);
  else
    insert into public.user_inventory (user_id, item_id) values (v_uid, v_item);
  end if;
  return jsonb_build_object('item_id', v_item, 'tier', v_tier, 'name', v_name, 'duplicate', v_dup, 'refund', v_refund, 'coins', 0, 'free', v_free);
end;
$function$;

create or replace function public.get_stars_products()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_super boolean;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if not public._stars_open_for(v_uid) then
    return '[]'::jsonb;
  end if;
  v_super := public._is_super_admin(v_uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'amount', p.amount, 'item_id', p.item_id, 'stars', p.stars,
      'owned', (p.item_id is not null or p.item_ids is not null)
               and public._stars_owned_count(v_uid, p.id) >= coalesce(array_length(p.item_ids, 1), 1),
      'owned_any', (p.item_id is not null or p.item_ids is not null) and public._stars_owned_count(v_uid, p.id) > 0)
      order by p.sort_order)
    from public.stars_products p
    where p.active and (p.released or v_super)
  ), '[]'::jsonb);
end;
$function$;

create or replace function public.stars_order_create(p_product text, p_preset text DEFAULT NULL::text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_p public.stars_products;
  v_item_name text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and not coalesce(is_blocked, false)) then
    raise exception 'account blocked';
  end if;
  if not public._stars_open_for(v_uid) then
    raise exception 'STARS:closed';
  end if;
  select * into v_p from public.stars_products where id = p_product and active and (released or public._is_super_admin(v_uid));
  if not found then
    raise exception 'STARS:unknown';
  end if;
  if (v_p.item_id is not null or v_p.item_ids is not null) and public._stars_owned_count(v_uid, v_p.id) > 0 then
    raise exception 'STARS:owned';
  end if;
  if v_p.kind = 'kit' then
    v_item_name := v_p.title;
  elsif v_p.item_id is not null then
    select name into v_item_name from public.shop_items where id = v_p.item_id;
  end if;
  if p_preset is not null and p_preset !~ '^[a-z0-9_]{1,24}$' then
    p_preset := null;
  end if;
  delete from public.stars_orders where user_id = v_uid and status = 'pending' and created_at < now() - interval '1 day';
  if (select count(*) from public.stars_orders where user_id = v_uid and status = 'pending' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'STARS:too_many';
  end if;
  insert into public.stars_orders (user_id, product_id, stars, preset) values (v_uid, v_p.id, v_p.stars, p_preset) returning id into v_id;
  return jsonb_build_object('order_id', v_id, 'product_id', v_p.id, 'kind', v_p.kind, 'amount', v_p.amount,
    'item_id', v_p.item_id, 'item_name', v_item_name, 'stars', v_p.stars);
end;
$function$;

create or replace function public.stars_precheck(p_order uuid, p_amount integer)
 returns text
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_o public.stars_orders;
  v_p public.stars_products;
begin
  select * into v_o from public.stars_orders where id = p_order;
  if not found or v_o.status <> 'pending' then
    return 'order';
  end if;
  if v_o.stars <> p_amount then
    return 'amount';
  end if;
  select * into v_p from public.stars_products where id = v_o.product_id;
  if not found or not v_p.active then
    return 'product';
  end if;
  if exists (select 1 from public.profiles where id = v_o.user_id and coalesce(is_blocked, false)) then
    return 'blocked';
  end if;
  if (v_p.item_id is not null or v_p.item_ids is not null) and public._stars_owned_count(v_o.user_id, v_p.id) > 0 then
    return 'owned';
  end if;
  return 'ok';
end;
$function$;

create or replace function public.stars_fulfill(p_order uuid, p_amount integer, p_charge_id text, p_provider_charge_id text, p_payer bigint)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_o public.stars_orders;
  v_p public.stars_products;
  v_bg text;
begin
  select * into v_o from public.stars_orders where id = p_order for update;
  if not found then
    raise exception 'STARS:order';
  end if;
  select * into v_p from public.stars_products where id = v_o.product_id;
  if v_o.status = 'paid' then
    return jsonb_build_object('already', true, 'user_id', v_o.user_id, 'kind', v_p.kind, 'amount', v_p.amount, 'item_id', v_p.item_id);
  end if;
  if exists (select 1 from public.stars_orders where telegram_charge_id = p_charge_id) then
    raise exception 'STARS:charge_reused';
  end if;
  if v_o.stars <> p_amount then
    raise exception 'STARS:amount';
  end if;

  if v_p.kind = 'coins' then
    update public.profiles set coins = coins + v_p.amount where id = v_o.user_id;
    insert into public.coin_transactions (user_id, amount, reason, label)
    values (v_o.user_id, v_p.amount, 'stars_purchase', 'Покупка за Звёзды: ' || v_p.amount || ' монет');
  elsif v_p.kind = 'keys' then
    insert into public.secret_box_free as f (user_id, opens) values (v_o.user_id, v_p.amount)
    on conflict (user_id) do update set opens = f.opens + v_p.amount;
  elsif v_p.kind = 'kit' then
    insert into public.user_inventory (user_id, item_id) select v_o.user_id, x from unnest(v_p.item_ids) as x on conflict do nothing;
  else
    insert into public.user_inventory (user_id, item_id) values (v_o.user_id, v_p.item_id) on conflict do nothing;
  end if;

  v_bg := case when v_p.kind = 'kit' then (select x from unnest(v_p.item_ids) as x where x like 'bg\_gl\_%' limit 1)
               when v_p.item_id like 'bg\_gl\_%' then v_p.item_id end;
  if v_bg is not null and v_o.preset is not null then
    insert into public.user_gl_presets as g (user_id, item_id, preset) values (v_o.user_id, v_bg, v_o.preset)
    on conflict (user_id, item_id) do update set preset = excluded.preset, updated_at = now();
  end if;

  update public.stars_orders
     set status = 'paid', paid_at = now(), telegram_charge_id = p_charge_id, provider_charge_id = p_provider_charge_id, payer_telegram_id = p_payer
   where id = v_o.id;
  return jsonb_build_object('already', false, 'user_id', v_o.user_id, 'kind', v_p.kind, 'amount', v_p.amount, 'item_id', v_p.item_id);
end;
$function$;

create or replace function public.sync_my_challenges(p_city text, p_timezone text)
 returns table(id bigint, challenge_id text, name text, description text, tier text, coin_reward integer, target integer, progress integer, completed_at timestamp with time zone)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
  v_week_coins int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  v_week_start := date_trunc('week', now() at time zone p_timezone) at time zone p_timezone;

  for v_row in
    select uc.id as row_id, uc.week_start, uc.target, uc.coin_reward, uc.city, c.metric, c.params, c.name as challenge_name
    from public.user_challenges uc
    join public.challenges c on c.id = uc.challenge_id
    where uc.user_id = v_uid and uc.settled = false
  loop
    -- Прогресс — по городу, для которого челлендж создан: московские уловы
    -- не закрывают батумскую неделю и наоборот, кто бы ни вызвал проверку.
    v_row_city := coalesce(v_row.city,
      case when (floor(extract(epoch from v_row.week_start) / 3600)::bigint % 24) = 21 then 'moscow' else 'batumi' end);
    v_progress := public.compute_challenge_progress(
      v_uid, v_row.metric, v_row.params, v_row.week_start, v_row.week_start + interval '7 days',
      public._city_prefix(v_row_city), public._city_tz(v_row_city)
    );

    if v_progress >= v_row.target then
      -- «and settled = false» + found: две одновременные проверки не
      -- заплатят дважды — вторая просто не найдёт незакрытую строку.
      update public.user_challenges uc set settled = true, completed_at = now() where uc.id = v_row.row_id and uc.settled = false;
      if found then
        v_credited := v_row.coin_reward * public.coin_multiplier(v_uid);
        update public.profiles p set coins = p.coins + v_credited where p.id = v_uid;
        insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, v_credited, 'challenge_reward', v_row.challenge_name);
        insert into public.notifications (user_id, kind, payload)
          values (v_uid, 'challenge_completed', jsonb_build_object('title', v_row.challenge_name, 'coins', v_credited));
        v_any_completed := true;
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

  -- Fires exactly once — the moment the LAST still-open slot for this week
  -- settles, this call's own diff already found at least one fresh
  -- completion, and afterward none of this week's rows are still open. Any
  -- earlier or later sync for an already-fully-done week won't re-enter
  -- this branch, since v_any_completed stays false when nothing changed.
  if v_any_completed and not exists (
    select 1 from public.user_challenges uc4
    where uc4.user_id = v_uid and uc4.week_start = v_week_start and uc4.completed_at is null
  ) then
    select coalesce(sum(uc5.coin_reward), 0) * public.coin_multiplier(v_uid) into v_week_coins
    from public.user_challenges uc5
    where uc5.user_id = v_uid and uc5.week_start = v_week_start;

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

    select ch.id into v_light_id from public.challenges ch
    where ch.tier = 'light' and ch.season is null and public._challenge_eligible(v_uid, ch.metric) and (ch.city_scope is null or ch.city_scope = p_city)
      and ch.id not in (
        select uc3.challenge_id from public.user_challenges uc3
        where uc3.user_id = v_uid and uc3.week_start >= v_week_start - interval '14 days'
      )
    order by random() limit 1;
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
$function$;

create or replace function public.queue_telegram_notification()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if new.kind not in ('sector_lost', 'partner_point_expiry', 'new_follower', 'catch_liked', 'moderation', 'award_granted', 'weekly_result', 'follow_catch',
                      'challenge_completed', 'challenges_week_done', 'challenge_deadline_soon', 'catch_comment', 'comment_reply',
                      'clan_invite', 'clan_join_request', 'clan_join_accepted', 'clan_kicked', 'clan_disbanded',
                      'clan_chest_reward', 'clan_race_result', 'clan_race_overtaken', 'clan_race_finished',
                      'clan_chat_mention', 'referral_joined', 'referral_reward', 'system_alert',
                      'hot_sector_week', 'hot_sector_won', 'legend_gained', 'legend_lost', 'bite_forecast', 'daily_reward_reminder',
                      'sector_attacked', 'support_reply', 'admin_gift', 'geo_bonus', 'catch_edited', 'clan_war_started', 'clan_war_reminder',
                      'catch_species_changed', 'sector_forecast', 'rating_overtaken',
                      'clan_hq_attacked', 'clan_hq_siege', 'clan_hq_saved', 'clan_hq_fell', 'clan_hq_siege_ours', 'clan_hq_siege_broken', 'clan_hq_taken', 'clan_buff_planned',
                      'clan_quest_done', 'clan_project_done', 'clan_item_bought', 'clan_recruit_joined', 'clan_recruit_paid', 'clan_week_digest', 'clan_nudge', 'clan_quest_ready') then
    return new;
  end if;

  if new.kind = 'follow_catch' and exists (
    select 1 from public.notifications n
    where n.user_id = new.user_id
      and n.created_at > now() - interval '3 hours'
      and n.id <> new.id
      and n.kind = 'follow_catch'
      and n.actor_id is not distinct from new.actor_id
  ) then
    return new;
  end if;

  insert into public.telegram_outbox (notification_id, chat_id, deliver_after)
  select new.id, p.telegram_id,
    -- Тревога не ждёт утра — остальные уведомления ночью копятся до 08:00.
    case when new.kind in ('system_alert', 'clan_hq_siege') then now() else public.notification_deliver_after(p.city) end
  from public.profiles p
  where p.id = new.user_id
    -- Alerts reach the admins even with game notifications switched off.
    and (p.tg_notifications_enabled or new.kind in ('system_alert', 'catch_edited', 'partner_point_expiry'))
    and p.telegram_id is not null
    and p.tg_unreachable_at is null;

  return new;
exception when others then
  return new;
end;
$function$;

update public.shop_items set purchasable = false, released = false
 where id in ('bg_gl_salute', 'skin_ny_garland', 'skin_ny_snowflakes', 'skin_ny_ornament', 'frame_ny_garland', 'name_ny_frost');
update public.stars_products set active = false, released = false where id in ('bg_gl_salute', 'skin_ny_garland', 'kit_ny');
delete from public.feature_release where key = 'new_year';

drop function if exists public.get_ny_advent();
drop function if exists public.claim_ny_advent(integer);
drop function if exists public._ny_advent_today(uuid);
drop function if exists public._ny_advent_reward(integer);
drop function if exists public.get_my_year_recap(integer);
drop function if exists public._ny_year_recap(uuid, integer);
drop function if exists public.ny_greeting_tick();
drop function if exists public._ny_sale_active();
drop function if exists public._ny_on(uuid);
drop function if exists public._ny_released();
drop function if exists public._ny_end();
drop table if exists public.ny_advent_claims;
alter table public.stars_orders drop column if exists amount;
alter table public.stars_products drop column if exists sale_until;
alter table public.shop_items drop column if exists sale_until;

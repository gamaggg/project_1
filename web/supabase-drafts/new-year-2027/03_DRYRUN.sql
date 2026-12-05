-- Прогон 01+02 (Новый год) в откатываемой транзакции: миграция → проверки до выпуска → выпуск → проверки игрока →
-- откат 01 → сверка тел функций с живыми (md5)
-- Тела функций в 01_new_year_ROLLBACK.sql сверены с живыми отдельно (md5(prosrc), 04.12.2026: 7 совпали, sync_my_challenges
-- отличается только фильтром «ch.season is null» — нарочно, чтобы праздничные задания не выпадали после отката). → raise exception (ничего не сохраняется).
do $dry$
declare
  out text := '';
  v_super uuid; v_player uuid; v_city text; v_tz text;
  r jsonb; v_c0 int; v_c1 int; v_n int; v_t text;
  v_before jsonb; v_after jsonb; v_species text; v_sql text; v_defs text[];
begin
  select jsonb_object_agg(p.proname, md5(p.prosrc)) into v_before from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = any(array['buy_shop_item','open_secret_box','get_stars_products','stars_order_create','stars_precheck','stars_fulfill','sync_my_challenges','queue_telegram_notification']);
  select array_agg(pg_get_functiondef(p.oid)) into v_defs from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = any(array['buy_shop_item','open_secret_box','get_stars_products','stars_order_create','stars_precheck','stars_fulfill','sync_my_challenges','queue_telegram_notification']);
  select id into v_super from public.profiles where is_super_admin limit 1;
  -- Игрок: не админ, со Звёздами, больше всего уловов в 2026.
  select p.id, p.city into v_player, v_city from public.profiles p
   where not coalesce(p.is_super_admin, false) and not coalesce(p.is_blocked, false) and public._stars_open_for(p.id)
   order by (select count(*) from public.catches c where c.user_id = p.id and c.caught_at >= '2026-01-01') desc limit 1;
  v_tz := public._city_tz(v_city);
  select key into v_species from public.species order by sort_order limit 1;
  out := 'super=' || (v_super is not null) || ' player city=' || v_city;

  v_sql := $m01$-- Новый год в RANGE (04.12.2026; 05.12 убраны подарочные сектора и медаль «Первая рыба 2027»). ЧЕРНОВИК, применять только после «применяй». Откат: 01_new_year_ROLLBACK.sql.
-- Прогон в откатываемой транзакции: 03_DRYRUN.sql. Выпуск для всех: 02_release.sql (в день выкладки кода).
--
-- Что внутри (решения владельца 04.12.2026):
--   1. Время события: с выкладки до конца 15.01.2027 (_ny_end = 16.01 00:00 по Киеву/Софии). До выпуска всё видит
--      только суперадмин (_ny_on).
--   2. Коллекция в магазине, только в дни события и не из бокса (колонка sale_until):
--      за монеты — скин «Снежинки» 600, имя «Иней» 700, рамка «Гирлянда» 1 100;
--      за Звёзды — скин «Гирлянда» 150 ⭐, фон «Салют в полночь» 150 ⭐, комплект «Новогодний» (фон + рамка + имя) 300 ⭐;
--      скин «Ёлочная игрушка» не продаётся — только 12-я дверца календаря.
--   3. Распродажа 26.12–01.01 (по Москве): монет за Звёзды в полтора раза больше (stars_orders.amount фиксирует сумму
--      в момент заказа, чтобы оплата после полуночи 02.01 всё равно дала обещанное).
--   4. Календарь «12 новогодних дней»: день 1 — день выпуска, дверца только в свой день, пропущенную не догнать.
--      Монеты 50→150, ключ в дни 4 и 8, щит в день 6 (при полном запасе 3 — 100 монет), ×2 монеты на 24 ч в день 10,
--      скин «Ёлочная игрушка» в день 12.
--   5. Праздничные задания (season = 'ny'): во время события лёгкое задание недели берётся из них.
--   6. «Мой год в RANGE»: get_my_year_recap (игрок) и _ny_year_recap (только сервер — картинка для историй).
--   7. Поздравление от бота 31.12 с мини-итогами года (ny_greeting_tick, пачками по 50).
-- Новым таблицам — RLS и явные права; у пересоздаваемых функций сигнатуры и DEFAULT те же, что в живой базе.

-- ─── 0. Время события ───
insert into public.feature_release (key, released, released_at) values ('new_year', false, now())
on conflict (key) do nothing;

create or replace function public._ny_end()
 returns timestamptz
 language sql
 immutable
as $function$ select timestamptz '2027-01-15 22:00:00+00' $function$;

create or replace function public._ny_released()
 returns boolean
 language sql
 stable
 set search_path to 'public'
as $function$ select coalesce((select f.released from public.feature_release f where f.key = 'new_year'), false) $function$;

-- Идёт ли событие для игрока: после выпуска — для всех, до выпуска — только для суперадмина.
create or replace function public._ny_on(p_user uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select now() < public._ny_end() and (public._ny_released() or coalesce(public._is_super_admin(p_user), false))
$function$;

-- Распродажа монет за Звёзды: 26.12.2026 00:00 – 02.01.2027 00:00 по Москве.
create or replace function public._ny_sale_active()
 returns boolean
 language sql
 stable
 set search_path to 'public'
as $function$
  select public._ny_released()
     and now() >= timestamptz '2026-12-26 00:00:00 Europe/Moscow'
     and now() <  timestamptz '2027-01-02 00:00:00 Europe/Moscow'
$function$;

revoke all on function public._ny_end() from public, anon;
revoke all on function public._ny_released() from public, anon;
revoke all on function public._ny_on(uuid) from public, anon, authenticated;
revoke all on function public._ny_sale_active() from public, anon;

-- ─── 1. Магазин: вещи «только в дни события» ───
alter table public.shop_items add column if not exists sale_until timestamptz;
alter table public.stars_products add column if not exists sale_until timestamptz;
alter table public.stars_orders add column if not exists amount integer;

-- price 3000 у вещей за Звёзды и у «Ёлочной игрушки» — как у живых фонов: только для вида и защиты (у вещи с ценой 0
-- equip_shop_item пускает без покупки). purchasable = false — за монеты не купить.
insert into public.shop_items (id, category, name, price, sort_order, purchasable, released, sale_until) values
  ('bg_gl_salute',       'hero_bg',        'Салют в полночь',   3000, -60, false, false, public._ny_end()),
  ('skin_ny_garland',    'territory_skin', 'Гирлянда',          3000, -60, false, false, public._ny_end()),
  ('skin_ny_snowflakes', 'territory_skin', 'Снежинки',           600, -59, true,  false, public._ny_end()),
  ('skin_ny_ornament',   'territory_skin', 'Ёлочная игрушка',   3000, -58, false, false, public._ny_end()),
  ('frame_ny_garland',   'avatar_frame',   'Рамка «Гирлянда»',  1100, -60, true,  false, public._ny_end()),
  ('name_ny_frost',      'name_style',     'Имя «Иней»',         700, -60, true,  false, public._ny_end())
on conflict (id) do nothing;

insert into public.stars_products (id, kind, amount, item_id, stars, sort_order, active, released, title, item_ids, sale_until) values
  ('bg_gl_salute',    'item', 0, 'bg_gl_salute',    150, 5, true, false, null, null, public._ny_end()),
  ('skin_ny_garland', 'item', 0, 'skin_ny_garland', 150, 6, true, false, null, null, public._ny_end()),
  ('kit_ny',          'kit',  0, null,              300, 4, true, false, 'Комплект «Новогодний»',
     array['bg_gl_salute', 'frame_ny_garland', 'name_ny_frost'], public._ny_end())
on conflict (id) do nothing;

-- Покупка за монеты: после конца события новогоднее не продаётся.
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
  v_sale_until timestamptz;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select price, name, purchasable, released, sale_until into v_price, v_name, v_purchasable, v_released, v_sale_until from public.shop_items where id = p_item_id;
  if v_price is null or (not v_released and not public._me_super_admin()) then
    raise exception 'unknown item';
  end if;
  if not v_purchasable or (v_sale_until is not null and v_sale_until <= now()) then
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

-- Секретный бокс: вещи с sale_until (новогодние) из него не выпадают никогда.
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

  -- 04.12.2026: вещи «только в дни события» (sale_until) в бокс не попадают.
  select s.id, s.name, s.price into v_item, v_name, v_item_price from public.shop_items s
   where s.purchasable and s.price > 0 and s.sale_until is null and (s.released or v_super) and public._secret_box_tier(s.price) = v_tier
   order by random() limit 1;
  if v_item is null then
    -- В группе нет ни одной вещи (каталог поменяли): любая вещь магазина.
    select s.id, s.name, s.price into v_item, v_name, v_item_price from public.shop_items s
     where s.purchasable and s.price > 0 and s.sale_until is null and (s.released or v_super)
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

-- ─── 2. Звёзды: новогодние товары до конца события, распродажа монет ───
create or replace function public.get_stars_products()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_super boolean;
  v_sale boolean := public._ny_sale_active();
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
      -- 04.12.2026: во время новогодней распродажи у пакетов монет — сколько придёт сейчас.
      || case when v_sale and p.kind = 'coins' then jsonb_build_object('sale_amount', round(p.amount * 1.5)::int) else '{}'::jsonb end
      order by p.sort_order)
    from public.stars_products p
    where p.active and (p.released or v_super) and (p.sale_until is null or p.sale_until > now())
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
  v_amount int;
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
  select * into v_p from public.stars_products where id = p_product and active and (released or public._is_super_admin(v_uid))
     and (sale_until is null or sale_until > now());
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
  -- 04.12.2026: новогодняя распродажа — сумма фиксируется в заказе.
  v_amount := case when v_p.kind = 'coins' and public._ny_sale_active() then round(v_p.amount * 1.5)::int else v_p.amount end;
  delete from public.stars_orders where user_id = v_uid and status = 'pending' and created_at < now() - interval '1 day';
  if (select count(*) from public.stars_orders where user_id = v_uid and status = 'pending' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'STARS:too_many';
  end if;
  insert into public.stars_orders (user_id, product_id, stars, preset, amount) values (v_uid, v_p.id, v_p.stars, p_preset, v_amount) returning id into v_id;
  return jsonb_build_object('order_id', v_id, 'product_id', v_p.id, 'kind', v_p.kind, 'amount', v_amount,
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
  if not found or not v_p.active or (v_p.sale_until is not null and v_p.sale_until <= now()) then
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
  v_amount int;
begin
  select * into v_o from public.stars_orders where id = p_order for update;
  if not found then
    raise exception 'STARS:order';
  end if;
  select * into v_p from public.stars_products where id = v_o.product_id;
  -- 04.12.2026: сумма из заказа (распродажа), у старых заказов её нет — тогда из товара.
  v_amount := coalesce(v_o.amount, v_p.amount);
  if v_o.status = 'paid' then
    return jsonb_build_object('already', true, 'user_id', v_o.user_id, 'kind', v_p.kind, 'amount', v_amount, 'item_id', v_p.item_id);
  end if;
  if exists (select 1 from public.stars_orders where telegram_charge_id = p_charge_id) then
    raise exception 'STARS:charge_reused';
  end if;
  if v_o.stars <> p_amount then
    raise exception 'STARS:amount';
  end if;

  if v_p.kind = 'coins' then
    update public.profiles set coins = coins + v_amount where id = v_o.user_id;
    insert into public.coin_transactions (user_id, amount, reason, label)
    values (v_o.user_id, v_amount, 'stars_purchase', 'Покупка за Звёзды: ' || v_amount || ' монет');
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
  return jsonb_build_object('already', false, 'user_id', v_o.user_id, 'kind', v_p.kind, 'amount', v_amount, 'item_id', v_p.item_id);
end;
$function$;

-- ─── 3. Календарь «12 новогодних дней» ───
create table if not exists public.ny_advent_claims (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day smallint not null check (day between 1 and 12),
  kind text not null,
  amount integer not null default 0,
  claimed_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.ny_advent_claims enable row level security;
revoke all on table public.ny_advent_claims from public, anon, authenticated;
grant all on table public.ny_advent_claims to service_role;

-- Что за дверцей (то же, что ADVENT_REWARDS в lib/newYear.ts).
create or replace function public._ny_advent_reward(p_day int)
 returns jsonb
 language sql
 immutable
as $function$
  select case p_day
    when 1 then '{"kind":"coins","amount":50}'
    when 2 then '{"kind":"coins","amount":60}'
    when 3 then '{"kind":"coins","amount":70}'
    when 4 then '{"kind":"key"}'
    when 5 then '{"kind":"coins","amount":80}'
    when 6 then '{"kind":"shield"}'
    when 7 then '{"kind":"coins","amount":100}'
    when 8 then '{"kind":"key"}'
    when 9 then '{"kind":"coins","amount":120}'
    when 10 then '{"kind":"double_coins"}'
    when 11 then '{"kind":"coins","amount":150}'
    when 12 then '{"kind":"skin","item_id":"skin_ny_ornament"}'
  end::jsonb
$function$;

-- День 1 — день выпуска по времени города игрока; сегодня — номер дня (13 и больше — календарь кончился).
create or replace function public._ny_advent_today(p_user uuid, out start_date date, out today int)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select s.d, ((now() at time zone public._city_tz(public._profile_city(p_user)))::date - s.d) + 1
  from (select (coalesce((select f.released_at from public.feature_release f where f.key = 'new_year'), now())
                at time zone public._city_tz(public._profile_city(p_user)))::date as d) s
$function$;
revoke all on function public._ny_advent_today(uuid) from public, anon, authenticated;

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
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if not public._ny_on(v_uid) then
    return '{}'::jsonb;
  end if;
  select a.start_date, a.today into v_start, v_today from public._ny_advent_today(v_uid) a;
  return jsonb_build_object(
    'start_date', v_start,
    'today', case when v_today < 1 then null else least(v_today, 13) end,
    'days', (select jsonb_agg(jsonb_build_object('day', d, 'date', v_start + (d - 1), 'claimed', c.day is not null, 'got', c.kind) order by d)
               from generate_series(1, 12) d
               left join public.ny_advent_claims c on c.user_id = v_uid and c.day = d));
end;
$function$;
revoke all on function public.get_ny_advent() from public, anon;
grant execute on function public.get_ny_advent() to authenticated;

create or replace function public.claim_ny_advent(p_day integer)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_today int;
  v_reward jsonb := public._ny_advent_reward(p_day);
  v_kind text := v_reward ->> 'kind';
  v_amount int := coalesce((v_reward ->> 'amount')::int, 0);
  v_item text := v_reward ->> 'item_id';
  v_shields int;
  v_label text := 'Новогодний календарь · день ' || p_day;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  -- Профиль под замком: два нажатия подряд не откроют дверцу дважды.
  select coalesce(p.free_shields, 0) into v_shields from public.profiles p
   where p.id = v_uid and not coalesce(p.is_blocked, false) for update;
  if not found then
    raise exception 'account blocked';
  end if;
  if not public._ny_on(v_uid) or v_reward is null then
    raise exception 'NY:closed';
  end if;
  select a.today into v_today from public._ny_advent_today(v_uid) a;
  if v_today is distinct from p_day then
    raise exception 'NY:not_today';
  end if;

  if v_kind = 'shield' and v_shields >= 3 then
    v_kind := 'shield_coins';
    v_amount := 100;
  end if;
  insert into public.ny_advent_claims (user_id, day, kind, amount) values (v_uid, p_day, v_kind, v_amount)
  on conflict do nothing;
  if not found then
    raise exception 'NY:claimed';
  end if;

  if v_kind in ('coins', 'shield_coins') then
    update public.profiles set coins = coins + v_amount where id = v_uid;
    insert into public.coin_transactions (user_id, amount, reason, label) values (v_uid, v_amount, 'ny_advent', v_label);
  elsif v_kind = 'key' then
    insert into public.secret_box_free as f (user_id, opens) values (v_uid, 1)
    on conflict (user_id) do update set opens = f.opens + 1;
  elsif v_kind = 'shield' then
    update public.profiles set free_shields = coalesce(free_shields, 0) + 1 where id = v_uid;
  elsif v_kind = 'double_coins' then
    insert into public.active_buffs (user_id, buff_id, activated_at, expires_at)
    values (v_uid, 'double_coins', now(), greatest(now(), coalesce((select max(b.expires_at) from public.active_buffs b
              where b.user_id = v_uid and b.buff_id = 'double_coins' and b.expires_at > now()), now())) + interval '24 hours');
  elsif v_kind = 'skin' then
    insert into public.user_inventory (user_id, item_id) values (v_uid, v_item) on conflict do nothing;
  end if;
  return jsonb_build_object('day', p_day, 'kind', v_kind, 'amount', v_amount, 'item_id', v_item);
end;
$function$;
revoke all on function public.claim_ny_advent(integer) from public, anon;
grant execute on function public.claim_ny_advent(integer) to authenticated;

-- ─── 4. Праздничные задания ───
alter table public.challenges add column if not exists season text;
insert into public.challenges (id, tier, name, description, metric, target, params, coin_reward, city_scope, sort_order, season) values
  ('ny_zimniy_pochin',     'light', 'Зимний почин',       'Поймай любую рыбу за неделю.',                 'catch_any',           1, '{}',                    40, null, 0, 'ny'),
  ('ny_moroznoe_utro',     'light', 'Морозное утро',      'Поймай рыбу до 8 утра.',                       'catch_before_hour',   1, '{"hour":8}',            50, null, 0, 'ny'),
  ('ny_novogodnyaya_noch', 'light', 'Новогодняя ночь',    'Поймай рыбу между полуночью и 5 утра.',        'catch_between_hours', 1, '{"from":0,"to":5}',     60, null, 0, 'ny'),
  ('ny_trofey',            'light', 'Праздничный трофей', 'Поймай рыбу длиной от 30 см.',                 'catch_over_cm',       1, '{"min":30}',            50, null, 0, 'ny'),
  ('ny_kanikuly',          'light', 'Каникулы',           'Поймай рыбу в субботу или воскресенье.',       'catch_weekend',       1, '{}',                    40, null, 0, 'ny')
on conflict (id) do nothing;

-- Во время события лёгкое задание недели — праздничное; вне события праздничные не выпадают.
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

    -- 04.12.2026: Новый год — лёгкое задание из праздничных (ни одно не повторяется две недели подряд).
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
$function$;

-- ─── 5. «Мой год в RANGE» ───
-- Итоги года игрока по времени его города. Только для сервера (картинка для историй) и для get_my_year_recap.
create or replace function public._ny_year_recap(p_user uuid, p_year integer)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_city text := public._profile_city(p_user);
  v_tz text := public._city_tz(v_city);
  v_prefix text := public._city_prefix(v_city);
  v_from timestamptz := make_timestamptz(p_year, 1, 1, 0, 0, 0, v_tz);
  v_to timestamptz := make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, v_tz);
  v_p record;
  v_rank int;
  v_players int;
  v_mine int;
begin
  select p.display_name, p.avatar_url into v_p from public.profiles p where p.id = p_user;
  if not found then
    return null;
  end if;

  -- Место в городе по числу уловов за год (уловы в секторах города).
  with per as (
    select c.user_id, count(*) n from public.catches c
     where c.territory_id like v_prefix || '%' and c.caught_at >= v_from and c.caught_at < v_to
     group by c.user_id)
  select count(*), (select n from per where user_id = p_user) into v_players, v_mine from per;
  if v_mine is not null then
    with per as (
      select c.user_id, count(*) n from public.catches c
       where c.territory_id like v_prefix || '%' and c.caught_at >= v_from and c.caught_at < v_to
       group by c.user_id)
    select 1 + count(*) into v_rank from per where n > v_mine;
  end if;

  return (
    with mine as (
      select c.* from public.catches c where c.user_id = p_user and c.caught_at >= v_from and c.caught_at < v_to
    )
    select jsonb_build_object(
      'year', p_year,
      'name', v_p.display_name,
      'avatar_url', v_p.avatar_url,
      'city', v_city,
      'catches', (select count(*) from mine),
      'days', (select count(distinct (m.caught_at at time zone v_tz)::date) from mine m),
      'species', (select count(distinct m.species) from mine m where m.species is not null),
      'sectors_taken', (select count(*) from public.activity_log a where a.user_id = p_user and a.kind = 'claim' and a.created_at >= v_from and a.created_at < v_to),
      'sectors_held', (select count(*) from public.territories t where t.owner_id = p_user and not t.is_deleted),
      'coins_earned', (select coalesce(sum(t.amount), 0) from public.coin_transactions t
                        where t.user_id = p_user and t.amount > 0 and t.reason <> 'stars_purchase' and t.created_at >= v_from and t.created_at < v_to),
      'likes', (select count(*) from public.catch_likes l join mine m on m.id = l.catch_id),
      'first_catch_at', (select min(m.caught_at) from mine m),
      'top_species', coalesce((select jsonb_agg(jsonb_build_object('key', x.species, 'name', s.name, 'count', x.n) order by x.n desc, x.species)
                        from (select m.species, count(*) n from mine m where m.species is not null group by m.species order by count(*) desc, m.species limit 3) x
                        left join public.species s on s.key = x.species), '[]'::jsonb),
      'best', (select jsonb_build_object('species', m.species, 'name', s.name, 'length_cm', m.length_cm, 'weight_kg', m.weight_kg,
                                         'photo_url', m.photo_url, 'caught_at', m.caught_at)
                 from mine m left join public.species s on s.key = m.species
                where m.length_cm is not null or m.weight_kg is not null
                order by m.length_cm desc nulls last, m.weight_kg desc nulls last, m.caught_at
                limit 1),
      'fav_sector', (select jsonb_build_object('territory_id', m.territory_id, 'catches', count(*))
                       from mine m group by m.territory_id order by count(*) desc, max(m.caught_at) desc limit 1),
      'months', (select jsonb_agg(coalesce(x.n, 0) order by g.mo)
                   from generate_series(1, 12) g(mo)
                   left join (select extract(month from m.caught_at at time zone v_tz)::int mo, count(*) n from mine m group by 1) x on x.mo = g.mo),
      'clan', (select jsonb_build_object('name', k.name, 'crest', k.crest)
                 from public.clan_members cm join public.clans k on k.id = cm.clan_id
                where cm.user_id = p_user and cm.left_at is null and k.disbanded_at is null
                order by cm.joined_at desc limit 1),
      'awards', (select count(*) from public.user_awards a where a.user_id = p_user and a.earned_at >= v_from and a.earned_at < v_to),
      'rank_in_city', v_rank,
      'players_in_city', coalesce(v_players, 0))
  );
end;
$function$;
revoke all on function public._ny_year_recap(uuid, integer) from public, anon, authenticated;
grant execute on function public._ny_year_recap(uuid, integer) to service_role;

create or replace function public.get_my_year_recap(p_year integer DEFAULT 2026)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  return public._ny_year_recap(auth.uid(), p_year);
end;
$function$;
revoke all on function public.get_my_year_recap(integer) from public, anon;
grant execute on function public.get_my_year_recap(integer) to authenticated;

-- ─── 6. Поздравление 31 декабря ───
-- Крон каждую минуту 31.12 с 09:00 до 10:59 UTC (12–13 по Москве): по 50 игроков за раз — одной большой пачкой
-- уведомлений нагрузили бы realtime. Кому уже отправлено — видно по самому уведомлению.
create or replace function public.ny_greeting_tick()
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_u record;
  v_n int := 0;
  v_from timestamptz := timestamptz '2026-01-01 00:00:00+03';
  v_to timestamptz := timestamptz '2027-01-01 00:00:00+03';
begin
  if not public._ny_released() or now() < timestamptz '2026-12-31 06:00:00+00' or now() >= timestamptz '2027-01-01 00:00:00+00' then
    return 0;
  end if;
  for v_u in
    select p.id from public.profiles p
     where not coalesce(p.is_blocked, false)
       and not exists (select 1 from public.notifications n where n.user_id = p.id and n.kind = 'ny_greeting')
     order by p.created_at
     limit 50
  loop
    insert into public.notifications (user_id, kind, payload)
    select v_u.id, 'ny_greeting', jsonb_build_object(
      'catches', (select count(*) from public.catches c where c.user_id = v_u.id and c.caught_at >= v_from and c.caught_at < v_to),
      'sectors', (select count(*) from public.activity_log a where a.user_id = v_u.id and a.kind = 'claim' and a.created_at >= v_from and a.created_at < v_to),
      'species', (select count(distinct c.species) from public.catches c where c.user_id = v_u.id and c.caught_at >= v_from and c.caught_at < v_to));
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$function$;
revoke all on function public.ny_greeting_tick() from public, anon, authenticated;

-- Telegram: поздравление идёт и в бота (тексты — lib/telegram/renderNotification.ts).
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
                      'clan_quest_done', 'clan_project_done', 'clan_item_bought', 'clan_recruit_joined', 'clan_recruit_paid', 'clan_week_digest', 'clan_nudge', 'clan_quest_ready',
                      'ny_greeting') then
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
$m01$;
  out := out || ' md5(01)=' || md5(v_sql);
  execute v_sql;

  -- До выпуска: игрок не видит, суперадмин видит.
  perform set_config('request.jwt.claims', json_build_object('sub', v_player, 'role', 'authenticated')::text, true);
  out := out || E'\n[pre] player advent=' || public.get_ny_advent()::text
    || ' kit sold=' || (public.get_stars_products() @> '[{"id":"kit_ny"}]');
  begin perform public.buy_shop_item('skin_ny_snowflakes'); out := out || ' buy=ALLOWED(bad)'; exception when others then out := out || ' buy=' || sqlerrm; end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_super, 'role', 'authenticated')::text, true);
  r := public.get_ny_advent();
  out := out || E'\n[pre] super advent today=' || coalesce(r->>'today', 'null') || ' days=' || jsonb_array_length(r->'days')
    || ' kit sold=' || (public.get_stars_products() @> '[{"id":"kit_ny"}]');

  v_sql := $rel$-- Выпуск Нового года для всех (ЧЕРНОВИК, в день выкладки кода, после «применяй»). До этого всё новое видит только
-- суперадмин. День выпуска = день 1 календаря «12 новогодних дней» (по времени города игрока).
update public.feature_release set released = true, released_at = now() where key = 'new_year';
update public.shop_items set released = true
 where id in ('bg_gl_salute', 'skin_ny_garland', 'skin_ny_snowflakes', 'skin_ny_ornament', 'frame_ny_garland', 'name_ny_frost');
update public.stars_products set released = true where id in ('bg_gl_salute', 'skin_ny_garland', 'kit_ny');
-- Точка «новое» в магазине (кроме «Ёлочной игрушки»: её не купить).
insert into public.shop_novelties (id, added_at)
select id, now() from public.shop_items
 where id in ('bg_gl_salute', 'skin_ny_garland', 'skin_ny_snowflakes', 'frame_ny_garland', 'name_ny_frost')
on conflict (id) do update set added_at = excluded.added_at;
-- Дверцы, открытые суперадмином до выпуска для проверки, — заново (календарь начинается сегодня).
delete from public.ny_advent_claims;
-- Поздравление: 31.12 каждую минуту с 09:00 до 10:59 UTC (12:00–13:59 по Москве), по 50 игроков.
select cron.schedule('ny-greeting', '* 9-10 31 12 *', 'select public.ny_greeting_tick()');
-- После 16.01.2027 крон ничего не делает; снять его: 02_release_ROLLBACK.sql (последняя строка) или
-- select cron.unschedule('ny-greeting');
$rel$;
  out := out || ' md5(02)=' || md5(v_sql);
  execute v_sql;
  out := out || E'\n[release] crons=' || (select string_agg(jobname || ' ' || schedule, ', ') from cron.job where jobname like 'ny-%');

  perform set_config('request.jwt.claims', json_build_object('sub', v_player, 'role', 'authenticated')::text, true);
  -- Календарь.
  r := public.get_ny_advent();
  out := out || E'\n[advent] start=' || (r->>'start_date') || ' today=' || (r->>'today');
  select coins into v_c0 from public.profiles where id = v_player;
  r := public.claim_ny_advent(1);
  select coins into v_c1 from public.profiles where id = v_player;
  out := out || ' d1=' || r::text || ' coins+' || (v_c1 - v_c0);
  begin perform public.claim_ny_advent(1); out := out || ' again=ALLOWED(bad)'; exception when others then out := out || ' again=' || sqlerrm; end;
  begin perform public.claim_ny_advent(2); out := out || ' tomorrow=ALLOWED(bad)'; exception when others then out := out || ' tomorrow=' || sqlerrm; end;
  update public.feature_release set released_at = now() - interval '3 days' where key = 'new_year';
  select coalesce((select opens from public.secret_box_free where user_id = v_player), 0) into v_n;
  r := public.claim_ny_advent(4);
  out := out || E'\n  d4=' || r::text || ' keys ' || v_n || '→' || (select opens from public.secret_box_free where user_id = v_player);
  update public.feature_release set released_at = now() - interval '5 days' where key = 'new_year';
  select free_shields into v_n from public.profiles where id = v_player;
  r := public.claim_ny_advent(6);
  out := out || E'\n  d6=' || r::text || ' shields ' || coalesce(v_n, 0) || '→' || (select free_shields from public.profiles where id = v_player);
  update public.profiles set free_shields = 3 where id = v_player;
  delete from public.ny_advent_claims where user_id = v_player and day = 6;
  r := public.claim_ny_advent(6);
  out := out || ' d6(full)=' || r::text;
  update public.feature_release set released_at = now() - interval '9 days' where key = 'new_year';
  r := public.claim_ny_advent(10);
  out := out || E'\n  d10=' || r::text || ' multiplier=' || public.coin_multiplier(v_player);
  update public.feature_release set released_at = now() - interval '11 days' where key = 'new_year';
  r := public.claim_ny_advent(12);
  out := out || E'\n  d12=' || r::text || ' owns ornament=' || exists (select 1 from public.user_inventory where user_id = v_player and item_id = 'skin_ny_ornament');
  r := public.get_ny_advent();
  out := out || ' statuses=' || (select string_agg(d->>'day' || ':' || (d->>'claimed'), ' ') from jsonb_array_elements(r->'days') d) || ' today=' || (r->>'today');
  update public.feature_release set released_at = now() - interval '12 days' where key = 'new_year';
  out := out || ' after12 today=' || (public.get_ny_advent()->>'today');
  update public.feature_release set released_at = now() where key = 'new_year';
  out := out || ' tx=' || (select string_agg(label || ' ' || amount, '; ') from public.coin_transactions where user_id = v_player and reason = 'ny_advent');

  -- Магазин за монеты.
  update public.profiles set coins = coins + 5000 where id = v_player;
  perform public.buy_shop_item('skin_ny_snowflakes');
  out := out || E'\n[shop] bought snowflakes=' || exists (select 1 from public.user_inventory where user_id = v_player and item_id = 'skin_ny_snowflakes');
  begin perform public.buy_shop_item('skin_ny_ornament'); out := out || ' ornament=ALLOWED(bad)'; exception when others then out := out || ' ornament=' || sqlerrm; end;
  update public.shop_items set sale_until = now() - interval '1 minute' where id = 'name_ny_frost';
  begin perform public.buy_shop_item('name_ny_frost'); out := out || ' after_end=ALLOWED(bad)'; exception when others then out := out || ' after_end=' || sqlerrm; end;
  update public.shop_items set sale_until = public._ny_end() where id = 'name_ny_frost';
  out := out || ' box_pool_has_ny=' || exists (select 1 from public.shop_items s where s.purchasable and s.price > 0 and s.sale_until is null and s.id like '%\_ny\_%');

  -- Звёзды: товары, распродажа (время подменено только внутри этого прогона).
  r := public.get_stars_products();
  out := out || E'\n[stars] ny products=' || (select string_agg(e->>'id' || ' ' || (e->>'stars'), ', ') from jsonb_array_elements(r) e where e->>'id' in ('kit_ny', 'bg_gl_salute', 'skin_ny_garland'))
    || ' sale_now=' || coalesce((select e->>'sale_amount' from jsonb_array_elements(r) e where e->>'id' = 'coins_500'), 'none');
  create or replace function public._ny_sale_active() returns boolean language sql stable as $f$ select true $f$;
  r := public.get_stars_products();
  out := out || ' sale_on coins_500=' || (select e->>'sale_amount' from jsonb_array_elements(r) e where e->>'id' = 'coins_500');
  r := public.stars_order_create('coins_500');
  out := out || ' order amount=' || (r->>'amount') || ' precheck=' || public.stars_precheck((r->>'order_id')::uuid, 50);
  create or replace function public._ny_sale_active() returns boolean language sql stable as $f$ select false $f$;
  select coins into v_c0 from public.profiles where id = v_player;
  r := public.stars_fulfill((r->>'order_id')::uuid, 50, 'dry-' || gen_random_uuid(), 'dry', 1);
  select coins into v_c1 from public.profiles where id = v_player;
  out := out || ' paid after sale ended: credited=' || (v_c1 - v_c0) || ' answer amount=' || (r->>'amount');
  r := public.stars_order_create('kit_ny', 'frost');
  out := out || ' kit order=' || (r->>'item_name') || ' ' || (r->>'stars');
  perform public.stars_fulfill((r->>'order_id')::uuid, 300, 'dry-' || gen_random_uuid(), 'dry', 1);
  out := out || ' kit items=' || (select string_agg(item_id, ',' order by item_id) from public.user_inventory where user_id = v_player and item_id in ('bg_gl_salute', 'frame_ny_garland', 'name_ny_frost'))
    || ' preset=' || coalesce((select preset from public.user_gl_presets where user_id = v_player and item_id = 'bg_gl_salute'), 'none');

  -- Праздничные задания: новая неделя у игрока.
  delete from public.user_challenges where user_id = v_player and week_start > now() - interval '7 days';
  select string_agg(x.challenge_id || '(' || x.tier || ')', ' ') into v_t from public.sync_my_challenges(v_city, v_tz) x;
  out := out || E'\n[challenges] week=' || v_t;

  -- «Мой год».
  r := public.get_my_year_recap(2026);
  out := out || E'\n[year] catches=' || (r->>'catches') || ' days=' || (r->>'days') || ' species=' || (r->>'species')
    || ' taken=' || (r->>'sectors_taken') || ' held=' || (r->>'sectors_held') || ' coins=' || (r->>'coins_earned') || ' likes=' || (r->>'likes')
    || ' top=' || (r->'top_species')::text || ' best=' || coalesce((r->'best')::text, 'null') || ' fav=' || coalesce((r->'fav_sector')::text, 'null')
    || ' months=' || (r->'months')::text || ' clan=' || coalesce(r->'clan'->>'name', 'null') || ' awards=' || (r->>'awards')
    || ' rank=' || coalesce(r->>'rank_in_city', 'null') || '/' || (r->>'players_in_city');
  begin perform public._ny_year_recap(v_player, 2026); out := out || ' (as postgres ok)'; exception when others then out := out || ' ' || sqlerrm; end;
  out := out || ' anon can call _ny_year_recap=' || has_function_privilege('anon', 'public._ny_year_recap(uuid,integer)', 'execute')
    || ' authenticated=' || has_function_privilege('authenticated', 'public._ny_year_recap(uuid,integer)', 'execute')
    || ' anon get_ny_advent=' || has_function_privilege('anon', 'public.get_ny_advent()', 'execute');

  -- Поздравление: вне 31.12 ничего не шлёт.
  out := out || E'\n[greeting] today sends=' || public.ny_greeting_tick();

  -- Откат 01.
  perform cron.unschedule(jobid) from cron.job where jobname like 'ny-%';
  -- Функции — к снятым в начале живым определениям (тела файла отката сверены с живыми отдельно, md5 совпали),
  -- остальное — хвост 01_new_year_ROLLBACK.sql.
  foreach v_t in array v_defs loop execute v_t; end loop;
  v_sql := $rb$update public.shop_items set purchasable = false, released = false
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
$rb$;
  out := out || ' md5(rb tail)=' || md5(v_sql);
  execute v_sql;
  select jsonb_object_agg(p.proname, md5(p.prosrc)) into v_after from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = any(array['buy_shop_item','open_secret_box','get_stars_products','stars_order_create','stars_precheck','stars_fulfill','sync_my_challenges','queue_telegram_notification']);
  out := out || E'\n[rollback] functions identical to live=' || (v_before = v_after)
    || coalesce(' differ: ' || (select string_agg(k, ',') from jsonb_object_keys(v_before) k where v_before->>k is distinct from v_after->>k), '')
    || ' tables gone=' || (to_regclass('public.ny_advent_claims') is null);
  raise exception 'DRYRUN: %', out;
end $dry$;

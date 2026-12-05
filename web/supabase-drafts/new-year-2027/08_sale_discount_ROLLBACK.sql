-- ОТКАТ 08: возвращает бонус +50% к монетам 26.12–01.01 (как в 01_new_year.sql), цены коллекции без скидки, «Снежинки» 600.
begin;
update public.shop_items set price = 600 where id = 'skin_ny_snowflakes';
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

commit;

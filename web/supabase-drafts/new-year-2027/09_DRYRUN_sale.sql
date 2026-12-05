-- Пробный прогон 08 (05.12.2026): скидки 40%/30% и «Снежинки» 1100 до и после выпуска, покупки за обычного игрока; в конце raise exception = всё откатывается.
do $$
declare
  u uuid := '77c8ade9-7df4-4f81-a32c-61153d9a859e';
  r text := '';
  j jsonb;
  o uuid;
  c0 int; c1 int; k0 int; k1 int;
begin
  execute $m08$update public.shop_items set price = 1100 where id = 'skin_ny_snowflakes';
create or replace function public._ny_sale_active()
 returns boolean
 language sql
 stable
 set search_path to 'public'
as $function$
  select now() < public._ny_end()
     and (public._ny_released() or coalesce(public._is_super_admin(auth.uid()), false))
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
      || case when v_sale and p.kind in ('coins', 'keys') then jsonb_build_object('stars', round(p.stars * 0.6)::int, 'old_stars', p.stars)
              when v_sale and p.id in ('kit_ny', 'bg_gl_salute', 'skin_ny_garland', 'frame_ny_garland', 'name_ny_frost') then jsonb_build_object('stars', round(p.stars * 0.7)::int, 'old_stars', p.stars)
              else '{}'::jsonb end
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
  v_stars int;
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
  v_amount := v_p.amount;
  v_stars := case when v_p.kind in ('coins', 'keys') and public._ny_sale_active() then round(v_p.stars * 0.6)::int
                  when v_p.id in ('kit_ny', 'bg_gl_salute', 'skin_ny_garland', 'frame_ny_garland', 'name_ny_frost') and public._ny_sale_active() then round(v_p.stars * 0.7)::int
                  else v_p.stars end;
  delete from public.stars_orders where user_id = v_uid and status = 'pending' and created_at < now() - interval '1 day';
  if (select count(*) from public.stars_orders where user_id = v_uid and status = 'pending' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'STARS:too_many';
  end if;
  insert into public.stars_orders (user_id, product_id, stars, preset, amount) values (v_uid, v_p.id, v_stars, p_preset, v_amount) returning id into v_id;
  return jsonb_build_object('order_id', v_id, 'product_id', v_p.id, 'kind', v_p.kind, 'amount', v_amount,
    'item_id', v_p.item_id, 'item_name', v_item_name, 'stars', v_stars);
end;
$function$;

$m08$;

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := r || 'BEFORE: ' || (select string_agg(x->>'id' || '=' || (x->>'stars') || coalesce('/' || (x->>'old_stars'), ''), ',') from jsonb_array_elements(public.get_stars_products()) x where x->>'kind' in ('coins','keys'));
  j := public.stars_order_create('coins_500', null)::jsonb; r := r || ' | order before=' || (j->>'stars');
  execute 'reset role';

  update public.feature_release set released = true, released_at = now() where key = 'new_year';
  update public.shop_items set released = true where id in ('bg_gl_salute','skin_ny_garland','skin_ny_snowflakes','skin_ny_ornament','frame_ny_garland','name_ny_frost');
  update public.stars_products set released = true where id in ('bg_gl_salute','skin_ny_garland','frame_ny_garland','name_ny_frost','kit_ny');
  r := r || ' | snowflakes=' || (select price from public.shop_items where id = 'skin_ny_snowflakes');

  execute 'set local role authenticated';
  r := r || ' || AFTER: ' || (select string_agg(x->>'id' || '=' || (x->>'stars') || coalesce('/' || (x->>'old_stars'), ''), ',') from jsonb_array_elements(public.get_stars_products()) x where x->>'id' like 'coins%' or x->>'id' like 'keys%' or x->>'id' in ('kit_ny','bg_gl_salute','skin_ny_garland','frame_ny_garland','name_ny_frost','kit_gl_aurora','bg_gl_aurora'));
  j := public.stars_order_create('coins_500', null)::jsonb; o := (j->>'order_id')::uuid; r := r || ' | order coins_500=' || (j->>'stars') || '/' || (j->>'amount');
  execute 'reset role';
  select coins into c0 from public.profiles where id = u;
  r := r || ' | precheck 30=' || public.stars_precheck(o, 30) || ', 50=' || public.stars_precheck(o, 50);
  j := public.stars_fulfill(o, 30, 'dry-' || o, 'dry', 1)::jsonb;
  select coins into c1 from public.profiles where id = u;
  r := r || ' | coins +' || (c1 - c0);

  execute 'set local role authenticated';
  j := public.stars_order_create('keys_3', null)::jsonb; o := (j->>'order_id')::uuid; r := r || ' | order keys_3=' || (j->>'stars');
  execute 'reset role';
  select coalesce((select opens from public.secret_box_free where user_id = u), 0) into k0;
  j := public.stars_fulfill(o, 60, 'dry-' || o, 'dry', 1)::jsonb;
  select coalesce((select opens from public.secret_box_free where user_id = u), 0) into k1;
  r := r || ' | keys +' || (k1 - k0);

  execute 'set local role authenticated';
  j := public.stars_order_create('kit_ny', 'city')::jsonb; o := (j->>'order_id')::uuid; r := r || ' | order kit_ny=' || (j->>'stars');
  execute 'reset role';
  r := r || ' | precheck 210=' || public.stars_precheck(o, 210) || ', 300=' || public.stars_precheck(o, 300);
  j := public.stars_fulfill(o, 210, 'dry-' || o, 'dry', 1)::jsonb;
  r := r || ' | kit owned=' || coalesce((select string_agg(item_id, ',' order by item_id) from public.user_inventory where user_id = u and item_id in ('bg_gl_salute','frame_ny_garland','name_ny_frost')), 'none');

  execute 'set local role authenticated';
  j := public.stars_order_create('skin_ny_garland', null)::jsonb; r := r || ' | order garland skin=' || (j->>'stars');
  execute 'reset role';

  raise exception 'DRYRUN: %', r;
end $$;

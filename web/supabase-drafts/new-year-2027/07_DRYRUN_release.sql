-- Пробный прогон выпуска (05.12.2026): 02_release + действия обычного игрока, в конце raise exception = всё откатывается.
-- Игрок: обычный (не суперадмин), с Telegram и монетами. Шаги пишутся в r, ошибки шагов ловятся и тоже пишутся.
do $$
declare
  u uuid := '77c8ade9-7df4-4f81-a32c-61153d9a859e';
  r text := '';
  j jsonb;
  v_order uuid;
  v_stars int;
  c0 int; c1 int;
  procedure_ok boolean;
begin
  -- 02_release (без крона: cron.schedule в транзакции не нужен для проверки)
  update public.feature_release set released = true, released_at = now() where key = 'new_year';
  update public.shop_items set released = true where id in ('bg_gl_salute','skin_ny_garland','skin_ny_snowflakes','skin_ny_ornament','frame_ny_garland','name_ny_frost');
  update public.stars_products set released = true where id in ('bg_gl_salute','skin_ny_garland','frame_ny_garland','name_ny_frost','kit_ny');
  insert into public.shop_novelties (id, added_at) select id, now() from public.shop_items
   where id in ('bg_gl_salute','skin_ny_garland','skin_ny_snowflakes','frame_ny_garland','name_ny_frost')
  on conflict (id) do update set added_at = excluded.added_at;
  delete from public.ny_advent_claims;

  r := r || 'ny_on=' || public._ny_on(u);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  r := r || ' | shop_visible=' || (select string_agg(id||':'||price||':'||purchasable, ',' order by id) from public.shop_items where id like '%\_ny\_%' or id = 'bg_gl_salute');
  select jsonb_agg(x->>'id' || ':' || (x->>'stars')) into j from jsonb_array_elements(public.get_stars_products()::jsonb) x where x->>'id' in ('bg_gl_salute','skin_ny_garland','frame_ny_garland','name_ny_frost','kit_ny');
  r := r || ' | stars_products=' || coalesce(j::text, 'NONE');

  j := public.get_ny_advent()::jsonb;
  r := r || ' | advent first=' || (j->>'first') || ' today=' || (j->>'today') || ' days=' || jsonb_array_length(j->'days');

  execute 'reset role'; select coins into c0 from public.profiles where id = u; execute 'set local role authenticated';
  begin j := public.claim_ny_advent(1)::jsonb; r := r || ' | claim1=' || j::text; exception when others then r := r || ' | claim1 ERR ' || sqlerrm; end;
  begin perform public.claim_ny_advent(1); r := r || ' | claim1again=OK?!'; exception when others then r := r || ' | claim1again ERR ' || sqlerrm; end;
  begin perform public.claim_ny_advent(2); r := r || ' | claim2=OK?!'; exception when others then r := r || ' | claim2 ERR ' || sqlerrm; end;
  execute 'reset role'; select coins into c1 from public.profiles where id = u; execute 'set local role authenticated';
  r := r || ' | coins ' || c0 || '->' || c1;

  begin perform public.buy_shop_item('skin_ny_snowflakes'); r := r || ' | buy snowflakes OK'; exception when others then r := r || ' | buy snowflakes ERR ' || sqlerrm; end;
  begin perform public.buy_shop_item('frame_ny_garland'); r := r || ' | buy frame coins OK?!'; exception when others then r := r || ' | buy frame coins ERR ' || sqlerrm; end;
  begin perform public.buy_shop_item('skin_ny_ornament'); r := r || ' | buy ornament OK?!'; exception when others then r := r || ' | buy ornament ERR ' || sqlerrm; end;
  execute 'reset role'; select coins into c0 from public.profiles where id = u; execute 'set local role authenticated';
  r := r || ' | coins after=' || c0;

  begin
    j := public.stars_order_create('kit_ny', 'city')::jsonb;
    r := r || ' | order=' || j::text;
  exception when others then r := r || ' | order ERR ' || sqlerrm; end;

  execute 'reset role';
  select id, stars into v_order, v_stars from public.stars_orders where user_id = u order by created_at desc limit 1;
  begin
    r := r || ' | precheck=' || coalesce(public.stars_precheck(v_order, v_stars), 'null');
    j := public.stars_fulfill(v_order, v_stars, 'dryrun-charge-' || v_order, 'dryrun-prov', 1)::jsonb; r := r || ' | fulfill=' || j::text;
  exception when others then r := r || ' | fulfill ERR ' || sqlerrm; end;
  r := r || ' | preset=' || coalesce((select string_agg(k||'='||v, ',') from public.profiles p, jsonb_each_text(to_jsonb(p)) e(k,v) where p.id = u and k in ('hero_bg','equipped_frame','name_style')), '-');
  r := r || ' | owned=' || coalesce((select string_agg(item_id, ',' order by item_id) from public.user_inventory where user_id = u and (item_id like '%\_ny\_%' or item_id = 'bg_gl_salute')), 'none');

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin j := public.stars_order_create('frame_ny_garland', null)::jsonb; r := r || ' | order frame again=' || j::text; exception when others then r := r || ' | order frame again ERR ' || sqlerrm; end;
  begin j := public.get_my_year_recap(2026)::jsonb; r := r || ' | recap keys=' || (select string_agg(k, ',') from jsonb_object_keys(j) k); exception when others then r := r || ' | recap ERR ' || sqlerrm; end;
  execute 'reset role';
  r := r || ' | greeting_tick_now=' || public.ny_greeting_tick();

  raise exception 'DRYRUN: %', r;
end $$;

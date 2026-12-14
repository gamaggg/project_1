-- Dry run of 01 + 02 on ~482 000 sectors (333 295 synthetic ones in free prefixes), all rolled back.
do $dry$
declare pf text[]; t0 timestamptz; old_ms numeric; new_ms numeric; v_a jsonb; v_b jsonb; map_ms numeric := 1e9; i int; n int; out text; plan_ok boolean := false; l text;
  q text := $q$select id from public.territories_with_stats where id >= 'M' and id < 'N' and (owner_id is not null or catch_count > 0 or last_catch_at is not null or shield_until is not null or legend_id is not null or capturer_id is not null) order by id$q$;
begin
  perform set_config('statement_timeout', '0', true);
  select array_agg(p) into pf from (select chr(65+a)||chr(65+b) p from generate_series(0,25) a, generate_series(0,25) b
    where not exists (select 1 from public.city_config k where chr(65+a)||chr(65+b) like k.prefix || '%' or k.prefix like chr(65+a)||chr(65+b) || '%') limit 191) q0;
  insert into public.territories (id, kind, lat, lng, corners, is_deleted)
  select pf[k] || lpad(j::text, 4, '0'), 'river', 40 + random(), 30 + random(), null, false
  from generate_series(1, array_length(pf,1)) k, generate_series(1, 1745) j;

  -- the daily legends pass as it is now: time and result, then undone
  begin
    t0 := clock_timestamp(); perform public.refresh_sector_legends(null); old_ms := extract(epoch from clock_timestamp()-t0)*1000;
    select jsonb_agg(jsonb_build_array(territory_id, user_id, catches) order by territory_id) into v_a from public.sector_legends;
    raise exception 'undo';
  exception when others then if sqlerrm <> 'undo' then raise; end if;
  end;

  -- 01
  create index territories_owner_id_nn_idx on public.territories (owner_id) where owner_id is not null;
  drop index public.territories_owner_id_idx;
  alter index public.territories_owner_id_nn_idx rename to territories_owner_id_idx;
  analyze public.territories;
  -- 02
  execute $f02$create or replace function public.refresh_sector_legends(p_recent_minutes integer default 15)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  r record;
  v_old uuid;
  v_changed int := 0;
  v_notify boolean := p_recent_minutes is not null;
begin
  for r in
    select t.id as territory_id, l.user_id, l.catches
    from (select c.territory_id from public.catches c
           where c.caught_at > now() - interval '90 days'
          union
          select sl.territory_id from public.sector_legends sl) cand
    join public.territories t on t.id = cand.territory_id and not t.is_deleted
    left join lateral public._sector_legend(t.id) l on true
    where p_recent_minutes is null
    union all
    select t.id as territory_id, l.user_id, l.catches
    from (select distinct c.territory_id from public.catches c
           where c.caught_at > now() - make_interval(mins => p_recent_minutes)) rc
    join public.territories t on t.id = rc.territory_id and not t.is_deleted
    left join lateral public._sector_legend(t.id) l on true
    where p_recent_minutes is not null
  loop
    select user_id into v_old from public.sector_legends where territory_id = r.territory_id;
    if r.user_id is null then
      if v_old is not null then
        delete from public.sector_legends where territory_id = r.territory_id;
        v_changed := v_changed + 1;
      end if;
      continue;
    end if;
    if v_old is distinct from r.user_id then
      insert into public.sector_legends (territory_id, user_id, catches, since)
      values (r.territory_id, r.user_id, r.catches, now())
      on conflict (territory_id) do update set user_id = excluded.user_id, catches = excluded.catches, since = now();
      v_changed := v_changed + 1;
      if v_notify then
        insert into public.notifications (user_id, kind, territory_id, payload)
        values (r.user_id, 'legend_gained', r.territory_id, jsonb_build_object('catches', r.catches));
        if v_old is not null then
          insert into public.notifications (user_id, kind, actor_id, territory_id, payload)
          values (v_old, 'legend_lost', r.user_id, r.territory_id, jsonb_build_object('catches', r.catches));
        end if;
      end if;
    else
      update public.sector_legends set catches = r.catches where territory_id = r.territory_id;
    end if;
  end loop;
  return v_changed;
end;
$function$;$f02$;

  t0 := clock_timestamp(); perform public.refresh_sector_legends(null); new_ms := extract(epoch from clock_timestamp()-t0)*1000;
  select jsonb_agg(jsonb_build_array(territory_id, user_id, catches) order by territory_id) into v_b from public.sector_legends;
  if v_a is distinct from v_b then raise exception 'legends differ: % vs %', jsonb_array_length(v_a), jsonb_array_length(v_b); end if;
  if pg_get_function_arguments('public.refresh_sector_legends'::regproc) not like '%DEFAULT 15%' then raise exception 'DEFAULT lost'; end if;
  if (select pg_get_indexdef('public.territories_owner_id_idx'::regclass)) not like '%WHERE (owner_id IS NOT NULL)%' then raise exception 'index not partial'; end if;

  for i in 1..3 loop t0 := clock_timestamp(); execute 'select count(*) from (' || q || ') x' into n; map_ms := least(map_ms, extract(epoch from clock_timestamp()-t0)*1000); end loop;
  for l in execute 'explain ' || q loop if l ~ 'Index Scan using territories_pkey on territories t' then plan_ok := true; end if; end loop;
  out := format('rows=%s; legends_daily old=%sms new=%sms same=%s (%s legends); moscow_map=%sms (%s) by city range=%s; DEFAULT 15 kept; owner index partial',
    (select count(*) from public.territories), round(old_ms), round(new_ms), v_a is not distinct from v_b, coalesce(jsonb_array_length(v_b), 0),
    round(map_ms, 1), n, plan_ok);
  raise exception 'DRYRUN OK (откат): %', out;
end $dry$;

-- 14.12.2026 · Before the 5–6 city waves.
-- The daily full pass (refresh_sector_legends(null), cron 00:30 UTC) ran _sector_legend for every sector of every
-- city: 9 s today, ~3× with 482 000 sectors. A legend needs ≥ 10 catches in the last 90 days (_sector_legend), so
-- only sectors with a catch in 90 days can have one, and only sectors already in sector_legends can lose one.
-- The daily pass now looks at exactly those; the result is the same. The 15-minute pass is unchanged.
-- Signature and DEFAULT 15 kept (create or replace, same arguments).
create or replace function public.refresh_sector_legends(p_recent_minutes integer default 15)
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
$function$;

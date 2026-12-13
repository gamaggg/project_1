-- 13.12.2026: refresh_sector_legends(15), every 10 min, walks only sectors with a catch in the window.
-- Before: it scanned every non-deleted sector (148k after cities wave 4) with an EXISTS per row:
-- 1.4 s → 5 s average, up to 15 s, part of the load that took the database down on 13.12.
-- Same signature, DEFAULT 15 kept (rule: never lose DEFAULTs); null = full recount, as before.
set local lock_timeout = '3s';

CREATE OR REPLACE FUNCTION public.refresh_sector_legends(p_recent_minutes integer DEFAULT 15)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r record;
  v_old uuid;
  v_changed int := 0;
  v_notify boolean := p_recent_minutes is not null;
begin
  for r in
    select t.id as territory_id, l.user_id, l.catches
    from public.territories t
    left join lateral public._sector_legend(t.id) l on true
    where not t.is_deleted
      and p_recent_minutes is null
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

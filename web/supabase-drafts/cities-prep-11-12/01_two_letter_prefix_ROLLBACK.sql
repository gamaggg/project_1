-- Rollback of 01_two_letter_prefix.sql (only while every city_config.prefix is one letter).
do $$ begin
  if exists (select 1 from public.city_config where length(prefix) > 1) then
    raise exception 'two-letter cities exist: remove them first';
  end if;
end $$;

do $rewrite$
declare
  r record; v_fn text := null; v_def text; v_n int;
begin
  for r in
    select fn, old_text, new_text, cnt from (
    select * from (values
    (1, '_city_week_recap_more', 'c.territory_id like pfx.v || ''%''', 'left(c.territory_id, 1) = pfx.v', 1),
    (2, '_city_week_recap_more', 'a.territory_id like pfx.v || ''%''', 'left(a.territory_id, 1) = pfx.v', 1),
    (3, '_city_week_recap_more', 't.id like pfx.v || ''%''', 'left(t.id, 1) = pfx.v', 1),
    (4, '_clan_hq_attacker_clan', 'public._sector_city(p_territory_id)', 'public._prefix_city(left(p_territory_id, 1))', 1),
    (5, '_clan_member_left_shares', 't.id like public._city_prefix(new.city) || ''%''', 'public._prefix_city(left(t.id, 1)) = new.city', 1),
    (6, '_clan_week_events', '(select public._sector_prefix(k.territory_id) from public.catches k', '(select left(k.territory_id, 1) from public.catches k', 1),
    (7, '_geo_catch_bonus', 'public._sector_city(new.territory_id)', 'public._prefix_city(left(new.territory_id, 1))', 1),
    (8, 'admin_move_catch', 'if public._sector_city(v_from) <> public._sector_city(p_territory_id) then', 'if left(v_from, 1) <> left(p_territory_id, 1) then', 1),
    (9, 'admin_move_catch', 'public._sector_city(p_territory_id)', 'public._prefix_city(left(p_territory_id, 1))', 1),
    (10, 'admin_set_territory_kind', 'v_prefix text := public._sector_prefix(p_territory_id);', 'v_prefix text := left(p_territory_id, 1);', 1),
    (11, 'announce_hot_sectors', 'h.territory_id like public._city_prefix(p_city) || ''%''', 'left(h.territory_id, 1) = public._city_prefix(p_city)', 1),
    (12, 'confirm_catch', 'public._sector_city(p_territory_id)', 'public._prefix_city(left(p_territory_id, 1))', 1),
    (13, 'get_catch_comments', 'public._sector_city(ck.territory_id)', 'public._prefix_city(left(ck.territory_id, 1))', 1),
    (14, 'get_city_feed', 'c.territory_id like public._city_prefix(p_city) || ''%''', 'public._prefix_city(left(c.territory_id, 1)) = p_city', 1),
    (15, 'get_city_week_recap', 'c.territory_id like v_prefix || ''%''', 'left(c.territory_id, 1) = v_prefix', 2),
    (16, 'get_city_week_recap', 'a.territory_id like v_prefix || ''%''', 'left(a.territory_id, 1) = v_prefix', 2),
    (17, 'get_city_week_recap', 'k.territory_id like v_prefix || ''%''', 'left(k.territory_id, 1) = v_prefix', 1),
    (18, 'get_sector_insights', 'public._sector_city(p_territory_id)', 'public._prefix_city(left(p_territory_id, 1))', 1),
    (19, 'onboarding_due', 't.id like public._city_prefix(o.city) || ''%''', 'left(t.id, 1) = public._city_prefix(o.city)', 1),
    (20, 'onboarding_due', 'c.territory_id like public._city_prefix(o.city) || ''%''', 'left(c.territory_id, 1) = public._city_prefix(o.city)', 2),
    (21, 'onboarding_due', 'c2.territory_id like public._city_prefix(o.city) || ''%''', 'left(c2.territory_id, 1) = public._city_prefix(o.city)', 1),
    (22, 'onboarding_due', 'c3.territory_id like public._city_prefix(o.city) || ''%''', 'left(c3.territory_id, 1) = public._city_prefix(o.city)', 1),
    (23, 'queue_sector_forecast', 'x.tid like public._city_prefix(p_city) || ''%''', 'left(x.tid, 1) = public._city_prefix(p_city)', 1),
    (24, 'submit_geo_guess', 'id like public._city_prefix(v_city) || ''%''', 'left(id, 1) = public._city_prefix(v_city)', 1)
    ) as t(ord, fn, old_text, new_text, cnt)
    union all select 999, '~end', '', '', 0
    order by 1
    ) x
  loop
    if v_fn is not null and r.fn <> v_fn then
      execute v_def;  -- CREATE OR REPLACE from pg_get_functiondef: defaults, SECURITY DEFINER, search_path and grants stay
    end if;
    exit when r.fn = '~end';
    if r.fn is distinct from v_fn then
      v_fn := r.fn;
      v_def := pg_get_functiondef(('public.' || quote_ident(r.fn))::regproc);
    end if;
    v_n := (length(v_def) - length(replace(v_def, r.old_text, ''))) / length(r.old_text);
    if v_n <> r.cnt then
      raise exception '%: expected % of «%», found %', r.fn, r.cnt, r.old_text, v_n;
    end if;
    v_def := replace(v_def, r.old_text, r.new_text);
  end loop;
end
$rewrite$;

select cron.alter_job(j.jobid, command := $cmd$select public.rating_tick(c.id) from public.city_config c where exists (select 1 from public.catches k where k.caught_at >= now() - interval '8 days' and k.territory_id >= c.prefix and k.territory_id < chr(ascii(c.prefix) + 1));$cmd$)
from cron.job j where j.jobname = 'rating-tick';

drop trigger city_config_prefix_guard on public.city_config;
drop function public._city_config_prefix_guard();
alter table public.city_config drop constraint city_config_prefix_check;
alter table public.city_config add constraint city_config_prefix_check check (length(prefix) = 1);
drop function public._sector_prefix(text);
drop function public._sector_city(text);

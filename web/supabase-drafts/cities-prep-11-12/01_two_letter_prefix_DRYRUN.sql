-- Dry run: the outputs of the rewritten read-only functions before and after must match, and every live
-- sector must map to the same city as before. Ends with an exception, so nothing stays.
create temp table _dry_before on commit drop as
select 'feed_moscow' k, md5(coalesce((select jsonb_agg(x)::text from public.get_city_feed('moscow', 50) x), '')) v
union all select 'feed_batumi', md5(coalesce((select jsonb_agg(x)::text from public.get_city_feed('batumi', 50) x), ''))
union all select 'recap_moscow', md5(coalesce(public.get_city_week_recap('moscow', -1, null)::text, ''))
union all select 'recap_kazan', md5(coalesce(public.get_city_week_recap('kazan', -1, null)::text, ''))
union all select 'more_moscow', md5(coalesce(public._city_week_recap_more('moscow', now() - interval '14 days', now(), null)::text, ''))
union all select 'insights', md5(coalesce(public.get_sector_insights((select territory_id from public.catches order by caught_at desc limit 1), 30)::text, ''))
union all select 'onboarding', md5(coalesce((select jsonb_agg(x)::text from public.onboarding_due(500) x), ''));
create or replace function public._sector_city(p_id text)
 returns text
 language sql
 stable
 set search_path to 'public'
as $function$
  select coalesce((select c.id from public.city_config c where p_id like c.prefix || '%' order by length(c.prefix) desc limit 1), 'batumi')
$function$;

create or replace function public._sector_prefix(p_id text)
 returns text
 language sql
 stable
 set search_path to 'public'
as $function$
  select coalesce((select c.prefix from public.city_config c where p_id like c.prefix || '%' order by length(c.prefix) desc limit 1), left(p_id, 1))
$function$;

alter table public.city_config drop constraint city_config_prefix_check;
alter table public.city_config add constraint city_config_prefix_check check (prefix ~ '^[A-Z]{1,2}$');

create or replace function public._city_config_prefix_guard()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if exists (select 1 from public.city_config c
             where c.id <> new.id and (new.prefix like c.prefix || '%' or c.prefix like new.prefix || '%')) then
    raise exception 'city prefix % overlaps another city''s prefix', new.prefix;
  end if;
  return new;
end
$function$;
revoke execute on function public._city_config_prefix_guard() from public, anon, authenticated;

create trigger city_config_prefix_guard
  before insert or update of prefix on public.city_config
  for each row execute function public._city_config_prefix_guard();

do $rewrite$
declare
  r record; v_fn text := null; v_def text; v_n int;
begin
  for r in
    select fn, old_text, new_text, cnt from (
    select * from (values
    (1, '_city_week_recap_more', 'left(c.territory_id, 1) = pfx.v', 'c.territory_id like pfx.v || ''%''', 1),
    (2, '_city_week_recap_more', 'left(a.territory_id, 1) = pfx.v', 'a.territory_id like pfx.v || ''%''', 1),
    (3, '_city_week_recap_more', 'left(t.id, 1) = pfx.v', 't.id like pfx.v || ''%''', 1),
    (4, '_clan_hq_attacker_clan', 'public._prefix_city(left(p_territory_id, 1))', 'public._sector_city(p_territory_id)', 1),
    (5, '_clan_member_left_shares', 'public._prefix_city(left(t.id, 1)) = new.city', 't.id like public._city_prefix(new.city) || ''%''', 1),
    (6, '_clan_week_events', '(select left(k.territory_id, 1) from public.catches k', '(select public._sector_prefix(k.territory_id) from public.catches k', 1),
    (7, '_geo_catch_bonus', 'public._prefix_city(left(new.territory_id, 1))', 'public._sector_city(new.territory_id)', 1),
    (8, 'admin_move_catch', 'if left(v_from, 1) <> left(p_territory_id, 1) then', 'if public._sector_city(v_from) <> public._sector_city(p_territory_id) then', 1),
    (9, 'admin_move_catch', 'public._prefix_city(left(p_territory_id, 1))', 'public._sector_city(p_territory_id)', 1),
    (10, 'admin_set_territory_kind', 'v_prefix text := left(p_territory_id, 1);', 'v_prefix text := public._sector_prefix(p_territory_id);', 1),
    (11, 'announce_hot_sectors', 'left(h.territory_id, 1) = public._city_prefix(p_city)', 'h.territory_id like public._city_prefix(p_city) || ''%''', 1),
    (12, 'confirm_catch', 'public._prefix_city(left(p_territory_id, 1))', 'public._sector_city(p_territory_id)', 1),
    (13, 'get_catch_comments', 'public._prefix_city(left(ck.territory_id, 1))', 'public._sector_city(ck.territory_id)', 1),
    (14, 'get_city_feed', 'public._prefix_city(left(c.territory_id, 1)) = p_city', 'c.territory_id like public._city_prefix(p_city) || ''%''', 1),
    (15, 'get_city_week_recap', 'left(c.territory_id, 1) = v_prefix', 'c.territory_id like v_prefix || ''%''', 2),
    (16, 'get_city_week_recap', 'left(a.territory_id, 1) = v_prefix', 'a.territory_id like v_prefix || ''%''', 2),
    (17, 'get_city_week_recap', 'left(k.territory_id, 1) = v_prefix', 'k.territory_id like v_prefix || ''%''', 1),
    (18, 'get_sector_insights', 'public._prefix_city(left(p_territory_id, 1))', 'public._sector_city(p_territory_id)', 1),
    (19, 'onboarding_due', 'left(t.id, 1) = public._city_prefix(o.city)', 't.id like public._city_prefix(o.city) || ''%''', 1),
    (20, 'onboarding_due', 'left(c.territory_id, 1) = public._city_prefix(o.city)', 'c.territory_id like public._city_prefix(o.city) || ''%''', 2),
    (21, 'onboarding_due', 'left(c2.territory_id, 1) = public._city_prefix(o.city)', 'c2.territory_id like public._city_prefix(o.city) || ''%''', 1),
    (22, 'onboarding_due', 'left(c3.territory_id, 1) = public._city_prefix(o.city)', 'c3.territory_id like public._city_prefix(o.city) || ''%''', 1),
    (23, 'queue_sector_forecast', 'left(x.tid, 1) = public._city_prefix(p_city)', 'x.tid like public._city_prefix(p_city) || ''%''', 1),
    (24, 'submit_geo_guess', 'left(id, 1) = public._city_prefix(v_city)', 'id like public._city_prefix(v_city) || ''%''', 1)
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

select cron.alter_job(j.jobid, command := $cmd$select public.rating_tick(c.id) from public.city_config c where exists (select 1 from public.catches k where k.caught_at >= now() - interval '8 days' and k.territory_id >= c.prefix and k.territory_id < left(c.prefix, -1) || chr(ascii(right(c.prefix, 1)) + 1));$cmd$)
from cron.job j where j.jobname = 'rating-tick';

do $chk$
declare v_diff text; v_map int; v_left int; v_cmd text; v_guard text := 'none';
begin
  select string_agg(b.k, ', ') into v_diff from _dry_before b
  where b.v <> case b.k
    when 'feed_moscow' then md5(coalesce((select jsonb_agg(x)::text from public.get_city_feed('moscow', 50) x), ''))
    when 'feed_batumi' then md5(coalesce((select jsonb_agg(x)::text from public.get_city_feed('batumi', 50) x), ''))
    when 'recap_moscow' then md5(coalesce(public.get_city_week_recap('moscow', -1, null)::text, ''))
    when 'recap_kazan' then md5(coalesce(public.get_city_week_recap('kazan', -1, null)::text, ''))
    when 'more_moscow' then md5(coalesce(public._city_week_recap_more('moscow', now() - interval '14 days', now(), null)::text, ''))
    when 'insights' then md5(coalesce(public.get_sector_insights((select territory_id from public.catches order by caught_at desc limit 1), 30)::text, ''))
    when 'onboarding' then md5(coalesce((select jsonb_agg(x)::text from public.onboarding_due(500) x), '')) end;
  select count(*) into v_map from public.territories t where public._sector_city(t.id) <> public._prefix_city(left(t.id, 1));
  select count(*) into v_left from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname <> '_lower_first'
    and pg_get_functiondef(p.oid) ~ 'left\([a-z0-9_.]+, 1\)';
  select command into v_cmd from cron.job where jobname = 'rating-tick';
  -- a two-letter city works, an overlapping one is refused
  insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in)
    values ('drytest', 'CR', 'Europe/Moscow', 'fresh', 'frame_som', array['river'], 'тесте');
  if public._sector_city('CR0001') <> 'drytest' or public._sector_prefix('CR0001') <> 'CR' or public._sector_city('M12345') <> 'moscow' then
    raise exception 'two-letter mapping wrong';
  end if;
  begin
    insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in)
      values ('drytest2', 'C', 'Europe/Moscow', 'fresh', 'frame_som', array['river'], 'тесте');
  exception when others then v_guard := sqlerrm;
  end;
  raise exception 'DRYRUN OK? changed outputs: [%], remapped sectors: %, left(x,1) left in functions: %, guard: %, rating-tick: %',
    coalesce(v_diff, ''), v_map, v_left, v_guard, v_cmd;
end
$chk$;

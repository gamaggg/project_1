-- Прогон «Кругосветки» (всё откатывается: в конце raise exception с итогом).
-- Запуск: begin; <01_voyage.sql>; <00_ports_seed.sql>; <02_home_ports.sql>; <04_telegram.sql>; <этот файл>
-- 1. Для пробы Кругосветка считается с недели 09.11.2026 (а не с 14.12), чтобы были настоящие км.
-- 2. get_world_voyage от лица участника Fish-hook — что увидит экран.
-- 3. voyage_tick: первый прогон считает от родного города и сразу объявляет пройденное; потом «откатываем» к старту — второй прогон повторяет уведомления.
-- 4. Итоги ноября (_voyage_settle_month('2026-11-01')): места, трофеи лиг, город месяца, медали.
update public.voyage_config set start_week = date '2026-11-09' where id = 1;
create temp table _dry (k text, v jsonb) on commit drop;

do $t$
declare
  v_user uuid := (select m.user_id from public.clan_members m where m.clan_id = 36 and m.left_at is null order by m.joined_at limit 1);
  v_n bigint := (select coalesce(max(id), 0) from public.notifications);
  v_tr jsonb := (select jsonb_object_agg(id, trophies) from public.clans);
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  insert into _dry select 'screen', public.get_world_voyage();

  perform public.voyage_tick();
  insert into _dry select 'tick1 progress', (select jsonb_agg(to_jsonb(p) - 'updated_at') from public.voyage_progress p);
  update public.voyage_progress p set ports_passed = 0, countries = array[(select vp.country from public.voyage_ports vp join public.clans c on c.city = vp.city where c.id = p.clan_id)];
  perform public.voyage_tick();
  insert into _dry select 'tick2 notifications', (select jsonb_agg(x) from (
    select kind, payload->>'clan_name' as clan, payload - 'crest' - 'clan_id' - 'clan_name' as p, count(*) as users
    from public.notifications where id > v_n group by 1, 2, 3) x);

  perform public._voyage_settle_month(date '2026-11-01');
  perform public._voyage_settle_month(date '2026-11-01'); -- повторный вызов ничего не делает
  insert into _dry select 'november clans', (select jsonb_agg(to_jsonb(v) - 'settled_at' order by v.world_place) from public.voyage_months v where month = '2026-11-01');
  insert into _dry select 'november cities', (select jsonb_agg(to_jsonb(v)) from public.voyage_city_months v);
  insert into _dry select 'awards', (select jsonb_agg(x) from (select kind, subtitle, count(*) n from public.user_awards where kind like 'voyage_%' group by 1, 2) x);
  insert into _dry select 'trophies', (select jsonb_object_agg(c.name, (v_tr->>c.id::text)::int || ' → ' || c.trophies) from public.clans c where c.trophies <> (v_tr->>c.id::text)::int);
  insert into _dry select 'settle tick months', (select jsonb_agg(month) from public.voyage_seasons);
  -- 18.12: рамки за ноябрь, экран после итогов (свой клан в last.clans, frame_until), уведомления в очереди Telegram (04_telegram.sql).
  insert into _dry select 'frames', (select jsonb_agg(jsonb_build_object('clan', c.name, 'until', f.until, 'prev', f.prev_frame, 'worn', e.frame))
    from public.voyage_frames f join public.clans c on c.id = f.clan_id left join public.clan_equipped e on e.clan_id = f.clan_id);
  insert into _dry select 'screen after', (select jsonb_build_object('frame_until', w->'frame_until', 'last', w->'last') from (select public.get_world_voyage() w) x);
  insert into _dry select 'telegram queue', (select jsonb_object_agg(kind, n) from (select n.kind, count(*) n from public.telegram_outbox o join public.notifications n on n.id = o.notification_id
    where n.id > v_n and n.kind like 'clan_voyage_%' group by 1) x);

  raise exception 'DRYRUN %', (select jsonb_pretty(jsonb_object_agg(k, v)) from _dry);
end $t$;

-- «Кругосветка» — мировая битва кланов за месяц (черновик 17.12.2026, НЕ ПРИМЕНЁН).
-- Задание и решения: docs/50 Эксплуатация/Битва кланов 2.0 — предложение.md.
-- Порядок применения: 01_voyage.sql, затем 00_ports_seed.sql (порты из scripts/build-voyage-route.mjs), затем 03_cron.sql.
--
-- Как считается:
-- * км = метры «Дальнего заплыва» (clan_weeks.race_meters, с дневным потолком 150 м на игрока), 1 м = 5 км (решение 18.12.2026);
-- * недели считаются с voyage_config.start_week (местный понедельник); путь не обнуляется — копится из месяца в месяц;
-- * месяц Кругосветки — недели битвы, чьё воскресенье (по времени города) попадает в этот месяц;
-- * текущая неделя берётся живой из _clan_race_state.

create table if not exists public.voyage_config (
  id int primary key default 1 check (id = 1),
  ring_km int not null,
  -- Старт с недели 14.12.2026 (решение 17.12): метры этой недели — стартовые точки кланов.
  start_week date not null default date '2026-12-14'
);
insert into public.voyage_config (id, ring_km) values (1, 204719) on conflict (id) do nothing;

create table if not exists public.voyage_ports (
  seq int primary key,
  city text not null unique,
  country text not null,
  -- Крым, Тайвань, Фолкленды — свой код (crimea, tw, fk) и свой штамп с +5, как страна (решение 18.12.2026).
  km int not null
);

-- Круг заморожен (18.12.2026): города, появившиеся в игре позже, в круг не входят. Их кланы стартуют из ближайшего
-- порта круга (решение владельца 18.12.2026). Таблицу заполняет scripts/build-voyage-home-ports.mjs (02_home_ports.sql):
-- в базе нет координат городов, ближайший порт считает скрипт по lib/data/city.ts.
create table if not exists public.voyage_home_ports (
  city text primary key,
  port text not null references public.voyage_ports(city)
);

-- Итоги месяца по кланам и городам (история и таблица прошлого месяца).
create table if not exists public.voyage_months (
  clan_id bigint not null references public.clans(id) on delete cascade,
  month date not null,
  city text not null,
  km int not null,
  total_km int not null,
  world_place int not null,
  -- Лига на 1-е число и гонка месяца (лиги через запятую, сверху вниз: 'silver,bronze'), место в ней.
  league text not null,
  grp text not null,
  group_place int not null,
  trophies int not null default 0,
  settled_at timestamptz not null default now(),
  primary key (clan_id, month)
);
-- Лиги месяца (решение 18.12.2026): лига клана по трофеям фиксируется 1-го числа; лига, где меньше 4 живых кланов
-- (кто-то из состава ловил за 30 дней), на этот месяц объединяется с лигой ниже. Заполняет _voyage_form_groups.
create table if not exists public.voyage_month_leagues (
  clan_id bigint not null references public.clans(id) on delete cascade,
  month date not null,
  league text not null,
  alive boolean not null default false,
  primary key (clan_id, month)
);
create table if not exists public.voyage_month_groups (
  month date not null,
  league text not null,
  grp text not null,
  primary key (month, league)
);
-- Рамка «Кругосветка» (решение 18.12.2026): только 1-е место в лиге месяца, на весь следующий месяц. Надевается
-- сама при итогах; глава может снять и надеть снова, пока она действует (clan_shop_equip). Когда срок выходит, voyage_tick
-- возвращает рамку, что была до неё (prev_frame).
create table if not exists public.voyage_frames (
  clan_id bigint primary key references public.clans(id) on delete cascade,
  month date not null,
  until timestamptz not null,
  prev_frame text
);
create table if not exists public.voyage_city_months (
  city text not null,
  month date not null,
  km int not null,
  clans int not null,
  place int not null,
  primary key (city, month)
);
create table if not exists public.voyage_seasons (
  month date primary key,
  settled_at timestamptz not null default now()
);
-- Что уже объявлено клану: порты, страны, круги (чтобы уведомлять и награждать один раз).
create table if not exists public.voyage_progress (
  clan_id bigint primary key references public.clans(id) on delete cascade,
  ports_passed int not null default 0,
  countries text[] not null default '{}',
  laps int not null default 0,
  -- Для обгонов, встреч и визитов: км и точка на круге на прошлом тике.
  total_km int not null default 0,
  ring_pos int,
  updated_at timestamptz not null default now()
);
-- События между кланами (17.12.2026): прохождение города (pass), встреча (meet), визит в чужой родной город (visit),
-- обгон (overtake). Ключ не даёт повторить одно и то же уведомление.
create table if not exists public.voyage_events (
  kind text not null,
  clan_id bigint not null references public.clans(id) on delete cascade,
  other_id bigint not null default 0,
  key text not null,
  created_at timestamptz not null default now(),
  primary key (kind, clan_id, other_id, key)
);
create index if not exists voyage_events_pass_idx on public.voyage_events (key) where kind = 'pass';

alter table public.voyage_config enable row level security;
alter table public.voyage_ports enable row level security;
alter table public.voyage_home_ports enable row level security;
alter table public.voyage_months enable row level security;
alter table public.voyage_city_months enable row level security;
alter table public.voyage_seasons enable row level security;
alter table public.voyage_progress enable row level security;
alter table public.voyage_events enable row level security;
alter table public.voyage_month_leagues enable row level security;
alter table public.voyage_month_groups enable row level security;
alter table public.voyage_frames enable row level security;
create policy voyage_ports_read on public.voyage_ports for select using (true);
create policy voyage_home_ports_read on public.voyage_home_ports for select using (true);
create policy voyage_months_read on public.voyage_months for select using (true);
create policy voyage_city_months_read on public.voyage_city_months for select using (true);
-- Явные права (правило с 30.10.2026): читать — всем, писать — только функциям.
grant select on public.voyage_ports, public.voyage_home_ports, public.voyage_months, public.voyage_city_months to anon, authenticated;
revoke all on public.voyage_config, public.voyage_seasons, public.voyage_progress, public.voyage_events, public.voyage_month_leagues, public.voyage_month_groups, public.voyage_frames from anon, authenticated;

-- Лига по трофеям клана (пороги как в lib/data/clanLevels.ts).
create or replace function public._voyage_league(p_trophies int)
 returns text language sql immutable
as $$
  select case when p_trophies >= 1400 then 'legend' when p_trophies >= 900 then 'diamond' when p_trophies >= 500 then 'gold'
              when p_trophies >= 200 then 'silver' else 'bronze' end;
$$;

-- Лиги месяца. Каждый вызов дописывает лигу кланам, которых ещё нет (клан, созданный посреди месяца, — по трофеям
-- на момент появления). Группы считаются один раз за месяц: от высшей лиги к низшей копим лиги, пока в группе меньше
-- 4 живых кланов; хвост, где живых не набралось, присоединяется к группе выше. Пустая лига получает группу ближайшей
-- лиги ниже (или выше, если ниже нет) — туда попадёт клан, который в ней окажется.
create or replace function public._voyage_form_groups(p_month date)
 returns void language plpgsql security definer set search_path to 'public'
as $$
declare
  v_order text[] := array['legend', 'diamond', 'gold', 'silver', 'bronze'];
  v_l text;
  v_cur text[] := '{}';
  v_alive int := 0;
  v_groups text[] := '{}';
  v_g text;
  v_i int;
begin
  insert into public.voyage_month_leagues (clan_id, month, league, alive)
  select c.id, p_month, public._voyage_league(c.trophies),
    exists (select 1 from public.clan_members m join public.catches k on k.user_id = m.user_id
            where m.clan_id = c.id and m.left_at is null and k.caught_at > now() - interval '30 days')
  from public.clans c
  where c.disbanded_at is null and exists (select 1 from public.clan_members m where m.clan_id = c.id and m.left_at is null)
    and not exists (select 1 from public.voyage_month_leagues x where x.clan_id = c.id and x.month = p_month)
  on conflict do nothing;

  if exists (select 1 from public.voyage_month_groups where month = p_month) then return; end if;
  foreach v_l in array v_order loop
    if not exists (select 1 from public.voyage_month_leagues where month = p_month and league = v_l) then continue; end if;
    v_cur := v_cur || v_l;
    v_alive := v_alive + (select count(*)::int from public.voyage_month_leagues where month = p_month and league = v_l and alive);
    if v_alive >= 4 then
      v_groups := v_groups || array_to_string(v_cur, ',');
      v_cur := '{}';
      v_alive := 0;
    end if;
  end loop;
  if cardinality(v_cur) > 0 then
    if cardinality(v_groups) > 0 then
      v_groups[cardinality(v_groups)] := v_groups[cardinality(v_groups)] || ',' || array_to_string(v_cur, ',');
    else
      v_groups := array[array_to_string(v_cur, ',')];
    end if;
  end if;
  foreach v_g in array v_groups loop
    insert into public.voyage_month_groups (month, league, grp) select p_month, x, v_g from unnest(string_to_array(v_g, ',')) x;
  end loop;
  -- Пустые лиги: группа ближайшей лиги ниже, иначе выше.
  for v_i in 1 .. 5 loop
    if not exists (select 1 from public.voyage_month_groups where month = p_month and league = v_order[v_i]) then
      insert into public.voyage_month_groups (month, league, grp)
      select p_month, v_order[v_i], g.grp from public.voyage_month_groups g
      where g.month = p_month and g.league = any (v_order)
      order by case when array_position(v_order, g.league) > v_i then array_position(v_order, g.league) - v_i
                    else 10 + v_i - array_position(v_order, g.league) end
      limit 1;
    end if;
  end loop;
end;
$$;

-- Вклад игрока в путь клана: метры недельных битв (не км: 1 м = 5 км пути) за недели с p_from по p_to (начала недель города клана).
-- Для медалей (решение 18.12.2026): «Кругосветчик» и «Город месяца» — только тем, кто сам принёс клану хотя бы 10 м битвы (50 км пути).
create or replace function public._voyage_member_km(p_clan_id bigint, p_user uuid, p_from timestamptz, p_to timestamptz)
 returns int language sql stable security definer set search_path to 'public'
as $$
  select coalesce(sum(e.meters), 0)::int
  from generate_series(p_from, p_to, interval '7 days') ws
  cross join lateral public._clan_war_events(p_clan_id, ws) e
  where e.user_id = p_user;
$$;

-- Магазин клана: рамку «Кругосветка» глава может надеть, пока она действует (voyage_frames), и снять, как любую.
-- Остальное как было (живая версия 18.12.2026; прежняя — в 01_voyage_ROLLBACK.sql).
create or replace function public.clan_shop_equip(p_kind text, p_item text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare v_clan bigint;
begin
  select clan_id into v_clan from public._my_clan_membership(auth.uid());
  perform public._clan_leader_check(v_clan);
  if p_kind not in ('clan_skin', 'boat', 'frame') then raise exception 'CLAN:bad_item'; end if;
  if p_item = 'frame_champion' then
    if p_kind <> 'frame' or (select public._clan_level(xp) from public.clans where id = v_clan) < 10 then
      raise exception 'CLAN:not_owned';
    end if;
  elsif p_item = 'frame_voyage' then
    if p_kind <> 'frame' or not exists (select 1 from public.voyage_frames f where f.clan_id = v_clan and f.until > now()) then
      raise exception 'CLAN:not_owned';
    end if;
  elsif p_item is not null and not exists (
    select 1 from public.clan_items ci cross join lateral public._clan_shop_item(ci.item_id) s
     where ci.clan_id = v_clan and ci.item_id = p_item and s.kind = p_kind) then
    raise exception 'CLAN:not_owned';
  end if;
  insert into public.clan_equipped (clan_id) values (v_clan) on conflict do nothing;
  update public.clan_equipped set
    skin = case when p_kind = 'clan_skin' then p_item else skin end,
    boat = case when p_kind = 'boat' then p_item else boat end,
    frame = case when p_kind = 'frame' then p_item else frame end,
    updated_at = now()
  where clan_id = v_clan;
  -- Глава сам сменил рамку, пока действует «Кругосветка»: по окончании её срока ничего не возвращаем.
  if p_kind = 'frame' and p_item is distinct from 'frame_voyage' then
    update public.voyage_frames set prev_frame = p_item where clan_id = v_clan;
  end if;
end $function$;

-- Месяц недели: месяц её воскресенья по времени города.
create or replace function public._voyage_week_month(p_city text, p_ws timestamptz)
 returns date language sql stable set search_path to 'public'
as $$
  select date_trunc('month', ((p_ws at time zone public._city_tz(p_city)) + interval '6 days')::date)::date;
$$;

-- Последнее воскресенье месяца (конец сезона).
create or replace function public._voyage_month_end(p_month date)
 returns date language sql immutable
as $$
  select (d - ((extract(isodow from d)::int) % 7))::date
  from (select (date_trunc('month', p_month) + interval '1 month - 1 day')::date as d) x;
$$;

-- Км клана: всего с начала Кругосветки и за месяц p_month (по умолчанию — месяц текущей недели).
create or replace function public._voyage_clan_km(p_clan_id bigint, p_month date default null)
 returns table(total_km int, month_km int, month date)
 language sql stable security definer set search_path to 'public'
as $$
  with c as (select cl.city, public._city_tz(cl.city) as tz, public._city_week_start(cl.city, now()) as ws from public.clans cl where cl.id = p_clan_id),
  cfg as (select start_week from public.voyage_config where id = 1),
  m as (select coalesce(p_month, public._voyage_week_month(c.city, c.ws)) as month from c),
  weeks as (
    select w.week_start, w.race_meters as meters from public.clan_weeks w, c, cfg
    where w.clan_id = p_clan_id and w.week_start < c.ws and (w.week_start at time zone c.tz)::date >= cfg.start_week
    union all
    select c.ws, s.meters from c, cfg, public._clan_race_state(p_clan_id, c.ws) s
    where (c.ws at time zone c.tz)::date >= cfg.start_week
  )
  -- 1 метр недельной битвы = 5 км пути (решение 18.12.2026).
  select (5 * coalesce(sum(weeks.meters), 0))::int,
    (5 * coalesce(sum(weeks.meters) filter (where public._voyage_week_month(c.city, weeks.week_start) = m.month), 0))::int,
    m.month
  from c, m left join weeks on true
  group by m.month;
$$;

-- Порты, страны и круги клана при km пройденных км (для уведомлений и наград).
-- Порт круга, откуда плывёт клан города: сам город, если он в круге, иначе ближайший порт (voyage_home_ports).
-- null — город новый и ещё не внесён: такой клан тик пропускает, пока скрипт не добавит его порт.
create or replace function public._voyage_home_port(p_city text)
 returns text language sql stable set search_path to 'public' as $$
  select coalesce((select city from public.voyage_ports where city = p_city),
                  (select port from public.voyage_home_ports where city = p_city));
$$;

create or replace function public._voyage_position(p_city text, p_km int)
 returns table(ports_passed int, laps int, countries text[], last_city text)
 language sql stable set search_path to 'public'
as $$
  with cfg as (select ring_km from public.voyage_config where id = 1),
  h as (select seq, km from public.voyage_ports where city = public._voyage_home_port(p_city)),
  n as (select count(*)::int as n from public.voyage_ports),
  pos as (select (p_km / cfg.ring_km)::int as laps, (p_km % cfg.ring_km) as rest from cfg),
  passed as (
    select p.seq, p.city, p.country, (p.km - h.km + cfg.ring_km) % cfg.ring_km as d
    from public.voyage_ports p, h, cfg, pos
    where p.seq <> h.seq and (p.km - h.km + cfg.ring_km) % cfg.ring_km <= pos.rest
  )
  select pos.laps * n.n + (select count(*)::int from passed),
    pos.laps,
    -- В паспорте все страны круга, если он уже пройден хоть раз.
    case when pos.laps > 0 then (select array_agg(distinct country order by country) from public.voyage_ports)
         else coalesce((select array_agg(distinct x order by x) from (
           select country as x from passed
           union select country from public.voyage_ports where city = public._voyage_home_port(p_city)) y), '{}') end,
    coalesce((select city from passed order by d desc limit 1), p_city)
  from pos, n;
$$;

-- Экран «Кругосветка»: все кланы мира с км, свой клан, конец месяца, итоги прошлого месяца.
create or replace function public.get_world_voyage()
 returns jsonb language sql stable security definer set search_path to 'public'
as $$
  with mine as (
    -- Клан города из профиля, как во всём приложении (игрок может состоять в кланах разных городов).
    select clan_id from public._my_clan_membership(auth.uid())
  ),
  clans as (
    select c.id, c.name, c.city, c.crest, c.trophies,
      (select e.frame from public.clan_equipped e where e.clan_id = c.id) as frame,
      (select count(*) from public.clan_members m where m.clan_id = c.id and m.left_at is null)::int as members,
      k.total_km, k.month_km, k.month,
      l.league, g.grp
    from public.clans c cross join lateral public._voyage_clan_km(c.id) k
    left join public.voyage_month_leagues l on l.clan_id = c.id and l.month = k.month
    left join public.voyage_month_groups g on g.month = k.month and g.league = coalesce(l.league, public._voyage_league(c.trophies))
    where c.disbanded_at is null
      and exists (select 1 from public.clan_members m where m.clan_id = c.id and m.left_at is null)
  ),
  cur as (select max(month) as month from clans),
  last as (select max(month) as month from public.voyage_seasons)
  select jsonb_build_object(
    'month', (select month from cur),
    'ends', public._voyage_month_end((select month from cur)),
    'ring_km', (select ring_km from public.voyage_config where id = 1),
    'my_clan_id', (select clan_id from mine),
    -- До какого дня свой клан носит рамку «Кругосветка» (карточка в магазине клана), иначе null.
    'frame_until', (select f.until from public.voyage_frames f where f.clan_id = (select clan_id from mine) and f.until > now()),
    'clans', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'city', city, 'crest', crest, 'frame', frame,
        'trophies', trophies, 'members', members, 'total_km', total_km, 'month_km', month_km, 'league', league, 'group', grp)
        order by month_km desc, trophies desc, id) from clans), '[]'::jsonb),
    'last', (select jsonb_build_object(
        'month', l.month,
        'city', (select jsonb_build_object('city', city, 'km', km) from public.voyage_city_months where month = l.month and place = 1),
        'clans', (select jsonb_agg(jsonb_build_object('clan_id', v.clan_id, 'world_place', v.world_place, 'grp', v.grp, 'group_place', v.group_place, 'km', v.km, 'trophies', v.trophies) order by v.world_place)
                  from public.voyage_months v where v.month = l.month and (v.trophies > 0 or v.clan_id = (select clan_id from mine))))
      from last l where l.month is not null)
  );
$$;

-- Раз в полчаса: новые страны (+5 трофеев, решение 18.12.2026), полный круг (+500 трофеев, решение 18.12.2026; медаль) — уведомления всему клану;
-- о каждом пройденном городе не уведомляем (решение 17.12.2026: слишком часто). Между кланами (решение 17.12.2026):
-- * визит — клан прошёл чужой родной город: хозяевам «к вам зашёл клан X» (раз на пару и город за круг);
-- * встреча — два клана прошли один и тот же город в один день: обоим «встреча в Тбилиси» (пара — не чаще раза в 7 дней);
-- * обгон — клан догнал и обошёл другой на круге (были в пределах 3000 км): обоим, пара — не чаще раза в день.
create or replace function public.voyage_tick()
 returns void language plpgsql security definer set search_path to 'public'
as $$
declare
  r record;
  pos record;
  pr record;
  v record;
  o record;
  v_new text[];
  v_ring int := (select ring_km from public.voyage_config where id = 1);
  v_home int;
  v_pos int;
  v_today text := to_char(now() at time zone 'utc', 'YYYY-MM-DD');
begin
  -- Лиги месяца: группы — при первом тике месяца, новые кланы — по мере появления.
  perform public._voyage_form_groups(m.month)
  from (select distinct public._voyage_week_month(c.city, public._city_week_start(c.city, now())) as month
        from public.clans c where c.disbanded_at is null) m;

  drop table if exists _vt;
  create temp table _vt (id bigint, name text, last_city text, prev_total int, total int, prev_pos int, pos int) on commit drop;

  for r in
    select c.id, c.name, c.city, k.total_km, k.month
    from public.clans c cross join lateral public._voyage_clan_km(c.id) k
    where c.disbanded_at is null and k.total_km > 0 and public._voyage_home_port(c.city) is not null
  loop
    select * into pos from public._voyage_position(r.city, r.total_km);
    select * into pr from public.voyage_progress where clan_id = r.id;
    if not found then
      -- Первый раз: точка отсчёта — родной город (0 портов, только своя страна), чтобы порты и страны, пройденные
      -- до первого запуска тика, тоже объявились и наградились.
      insert into public.voyage_progress (clan_id, ports_passed, countries, laps)
      values (r.id, 0, array(select country from public.voyage_ports where city = public._voyage_home_port(r.city)), 0)
      returning * into pr;
    end if;
    v_new := array(select unnest(pos.countries) except select unnest(pr.countries));
    if cardinality(v_new) > 0 and pos.laps = pr.laps then
      update public.clans set trophies = trophies + 5 * cardinality(v_new) where id = r.id;
      perform public._clan_notify(m.user_id, 'clan_voyage_country', null, r.id,
        jsonb_build_object('countries', to_jsonb(v_new), 'trophies', 5 * cardinality(v_new), 'city', pos.last_city))
      from public.clan_members m where m.clan_id = r.id and m.left_at is null;
    end if;
    if pos.laps > pr.laps then
      update public.clans set trophies = trophies + 500 where id = r.id;
      perform public._clan_notify(m.user_id, 'clan_voyage_lap', null, r.id, jsonb_build_object('laps', pos.laps, 'trophies', 500))
      from public.clan_members m where m.clan_id = r.id and m.left_at is null;
      -- Медаль «Кругосветчик» (решение 18.12.2026): тем, кто в клане хотя бы 4 недели и принёс клану хотя бы 10 м битвы (50 км пути)
      -- за последние 4 недели (эта и три прошлые) — заскочившим в последний момент медали нет.
      insert into public.user_awards (user_id, kind, title, subtitle, description, period_key)
      select m.user_id, 'voyage_lap', 'Кругосветчик', 'Клан «' || c.name || '»',
        'Клан «' || c.name || '» прошёл полный круг Кругосветки (' || pos.laps || '-й).', r.id || ':' || pos.laps
      from public.clan_members m join public.clans c on c.id = m.clan_id
      where m.clan_id = r.id and m.left_at is null
        and m.joined_at <= now() - interval '28 days'
        and public._voyage_member_km(r.id, m.user_id, public._city_week_start(c.city, now()) - interval '21 days', public._city_week_start(c.city, now())) >= 10
      on conflict (user_id, kind, period_key) where period_key is not null do nothing;
    end if;

    -- Города, пройденные с прошлого тика (кроме своего родного).
    v_home := (select km from public.voyage_ports where city = public._voyage_home_port(r.city));
    for v in
      select p.city, (p.km - v_home + v_ring) % v_ring as d
      from public.voyage_ports p
      where p.city <> public._voyage_home_port(r.city)
        and floor((r.total_km - (p.km - v_home + v_ring) % v_ring)::numeric / v_ring)
          > floor((pr.total_km - (p.km - v_home + v_ring) % v_ring)::numeric / v_ring)
    loop
      insert into public.voyage_events (kind, clan_id, key) values ('pass', r.id, v.city || ':' || v_today) on conflict do nothing;
      -- Визит: хозяевам — кланам, чей это родной город (раз на пару и город за круг).
      for o in
        select c.id from public.clans c
        where public._voyage_home_port(c.city) = v.city and c.id <> r.id and c.disbanded_at is null
          and exists (select 1 from public.clan_members m where m.clan_id = c.id and m.left_at is null)
      loop
        insert into public.voyage_events (kind, clan_id, other_id, key) values ('visit', r.id, o.id, v.city || ':' || pos.laps) on conflict do nothing;
        if found then
          perform public._clan_notify(m.user_id, 'clan_voyage_visit', null, o.id, jsonb_build_object('other_id', r.id, 'other', r.name, 'city', v.city))
          from public.clan_members m where m.clan_id = o.id and m.left_at is null;
        end if;
      end loop;
      -- Встреча: другой клан прошёл этот же город сегодня (пара — не чаще раза в 7 дней).
      for o in
        select e.clan_id as id, c.name from public.voyage_events e join public.clans c on c.id = e.clan_id
        where e.kind = 'pass' and e.key = v.city || ':' || v_today and e.clan_id <> r.id
          and not exists (select 1 from public.voyage_events x where x.kind = 'meet' and x.clan_id = least(r.id, e.clan_id)
                            and x.other_id = greatest(r.id, e.clan_id) and x.created_at > now() - interval '7 days')
      loop
        insert into public.voyage_events (kind, clan_id, other_id, key) values ('meet', least(r.id, o.id), greatest(r.id, o.id), v.city || ':' || v_today) on conflict do nothing;
        perform public._clan_notify(m.user_id, 'clan_voyage_meet', null, r.id, jsonb_build_object('other_id', o.id, 'other', o.name, 'city', v.city))
        from public.clan_members m where m.clan_id = r.id and m.left_at is null;
        perform public._clan_notify(m.user_id, 'clan_voyage_meet', null, o.id, jsonb_build_object('other_id', r.id, 'other', r.name, 'city', v.city))
        from public.clan_members m where m.clan_id = o.id and m.left_at is null;
      end loop;
    end loop;

    v_pos := (v_home + r.total_km) % v_ring;
    insert into _vt values (r.id, r.name, pos.last_city, pr.total_km, r.total_km, pr.ring_pos, v_pos);
    update public.voyage_progress set ports_passed = pos.ports_passed, countries = pos.countries, laps = pos.laps,
      total_km = r.total_km, ring_pos = v_pos, updated_at = now() where clan_id = r.id;
  end loop;

  -- Обгоны: на прошлом тике b был впереди a (до 3000 км по кругу), теперь a впереди b. Пара — не чаще раза в день.
  for o in
    select a.id as a_id, a.name as a_name, a.last_city, b.id as b_id, b.name as b_name
    from _vt a join _vt b on b.id <> a.id
    where a.prev_pos is not null and b.prev_pos is not null and a.total > a.prev_total
      and ((b.prev_pos - a.prev_pos) % v_ring + v_ring) % v_ring between 1 and 3000
      and ((a.pos - b.pos) % v_ring + v_ring) % v_ring between 1 and 3000
  loop
    insert into public.voyage_events (kind, clan_id, other_id, key) values ('overtake', o.a_id, o.b_id, v_today) on conflict do nothing;
    if found then
      perform public._clan_notify(m.user_id, 'clan_voyage_overtake', null, o.a_id, jsonb_build_object('other_id', o.b_id, 'other', o.b_name, 'city', o.last_city))
      from public.clan_members m where m.clan_id = o.a_id and m.left_at is null;
      perform public._clan_notify(m.user_id, 'clan_voyage_overtaken', null, o.b_id, jsonb_build_object('other_id', o.a_id, 'other', o.a_name, 'city', o.last_city))
      from public.clan_members m where m.clan_id = o.b_id and m.left_at is null;
    end if;
  end loop;

  -- Старые прохождения городов не нужны (встречи — только в тот же день).
  delete from public.voyage_events where kind = 'pass' and created_at < now() - interval '3 days';

  -- Рамка «Кругосветка», срок вышел: возвращаем прежнюю (если глава её не сменил сам).
  update public.clan_equipped e set frame = f.prev_frame, updated_at = now()
  from public.voyage_frames f
  where f.clan_id = e.clan_id and f.until <= now() and e.frame = 'frame_voyage';
  delete from public.voyage_frames where until <= now();
end;
$$;

-- Итоги месяца: места в лиге месяца (трофеи +60/+40/+20, наград столько, сколько соперников), город месяца (медаль).
-- Повторный вызов за тот же месяц ничего не делает.
create or replace function public._voyage_settle_month(p_month date)
 returns void language plpgsql security definer set search_path to 'public'
as $$
declare
  r record;
  v_paid int;
  v_prize int;
  v_from timestamptz;
  v_to timestamptz;
  v_label text := (array['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'])[extract(month from p_month)::int] || ' ' || extract(year from p_month)::int;
begin
  if exists (select 1 from public.voyage_seasons where month = p_month) then return; end if;
  insert into public.voyage_seasons (month) values (p_month);

  drop table if exists _vy;
  create temp table _vy on commit drop as
  select c.id, c.name, c.city, c.trophies, k.month_km as km, k.total_km,
    coalesce(l.league, public._voyage_league(c.trophies)) as league,
    coalesce(g.grp, l.league, public._voyage_league(c.trophies)) as grp
  from public.clans c cross join lateral public._voyage_clan_km(c.id, p_month) k
  left join public.voyage_month_leagues l on l.clan_id = c.id and l.month = p_month
  left join public.voyage_month_groups g on g.month = p_month and g.league = coalesce(l.league, public._voyage_league(c.trophies))
  where c.disbanded_at is null
    and exists (select 1 from public.clan_members m where m.clan_id = c.id and m.left_at is null);

  -- Все кланы вместе: призов столько, сколько соперников (1 клан с км — 0, 2 — 1, 3 — 2, 4+ — 3).
  -- В каждой гонке призов столько, сколько соперников с км (1 — 0, 2 — 1, 3 — 2, 4+ — 3).
  for r in
    select v.*, row_number() over (order by v.km desc, v.trophies desc, v.id) as world_place,
      row_number() over (partition by v.grp order by v.km desc, v.trophies desc, v.id) as group_place,
      count(*) filter (where v.km > 0) over (partition by v.grp) as group_swam
    from _vy v
  loop
    v_paid := greatest(0, least(3, r.group_swam - 1));
    v_prize := case when r.km > 0 and r.group_place <= v_paid then (array[60, 40, 20])[r.group_place] else 0 end;
    insert into public.voyage_months (clan_id, month, city, km, total_km, world_place, league, grp, group_place, trophies)
    values (r.id, p_month, r.city, r.km, r.total_km, r.world_place, r.league, r.grp, r.group_place, v_prize);
    if v_prize > 0 then
      update public.clans set trophies = trophies + v_prize where id = r.id;
    end if;
    if r.km > 0 then
      perform public._clan_notify(m.user_id, 'clan_voyage_month', null, r.id,
        jsonb_build_object('month', p_month, 'km', r.km, 'world_place', r.world_place, 'grp', r.grp, 'group_place', r.group_place, 'trophies', v_prize))
      from public.clan_members m where m.clan_id = r.id and m.left_at is null;
    end if;
  end loop;

  -- Рамка «Кругосветка»: 1-е место в каждой лиге месяца (если оно с призом), до конца следующего месяца.
  insert into public.voyage_frames (clan_id, month, until, prev_frame)
  select v.clan_id, p_month, public._voyage_month_end((p_month + interval '1 month')::date) + interval '1 day',
    nullif((select e.frame from public.clan_equipped e where e.clan_id = v.clan_id), 'frame_voyage')
  from public.voyage_months v where v.month = p_month and v.group_place = 1 and v.trophies > 0
  -- Выиграл снова: срок продлевается, а вернётся та рамка, что была до первой «Кругосветки».
  on conflict (clan_id) do update set month = excluded.month, until = excluded.until;
  insert into public.clan_equipped (clan_id) select clan_id from public.voyage_frames where month = p_month on conflict do nothing;
  update public.clan_equipped e set frame = 'frame_voyage', updated_at = now()
  from public.voyage_frames f where f.clan_id = e.clan_id and f.month = p_month;

  insert into public.voyage_city_months (city, month, km, clans, place)
  select city, p_month, sum(km)::int, count(*) filter (where km > 0)::int, row_number() over (order by sum(km) desc, city)::int
  from _vy group by city having sum(km) > 0;

  -- Город месяца (решение 18.12.2026): медаль тем в кланах города, кто сам принёс своему клану хотя бы 10 м битвы (50 км пути) за
  -- недели этого месяца.
  v_from := (date_trunc('month', p_month) - interval '6 days');
  v_to := public._voyage_month_end(p_month) + interval '1 day';
  insert into public.user_awards (user_id, kind, title, subtitle, description, period_key)
  select m.user_id, 'voyage_city_month', 'Город месяца', cc.name_in, 'Кланы города обогнали весь мир в Кругосветке: ' || v_label || '.', to_char(p_month, 'YYYY-MM')
  from public.voyage_city_months w
  join public.city_config cc on cc.id = w.city
  join public.clans c on c.city = w.city and c.disbanded_at is null
  join public.clan_members m on m.clan_id = c.id and m.left_at is null
  where w.month = p_month and w.place = 1
    and (select coalesce(sum(public._voyage_member_km(c.id, m.user_id, ws, ws)), 0)
         from generate_series(public._city_week_start(c.city, v_from), public._city_week_start(c.city, v_to - interval '1 day'), interval '7 days') ws
         where public._voyage_week_month(c.city, ws) = p_month) >= 10
  on conflict (user_id, kind, period_key) where period_key is not null do nothing;
end;
$$;

-- Крон по понедельникам в 12:00 UTC (после итогов недели во всех городах): подводит каждый закончившийся месяц.
create or replace function public.voyage_settle_tick()
 returns void language plpgsql security definer set search_path to 'public'
as $$
declare
  v_cur date := public._voyage_week_month('batumi', public._city_week_start('batumi', now()));
  v_first date := date_trunc('month', (select start_week + 6 from public.voyage_config where id = 1))::date;
  m date;
begin
  for m in select d::date from generate_series(v_first, v_cur - interval '1 month', interval '1 month') d loop
    perform public._voyage_settle_month(m);
  end loop;
end;
$$;

revoke all on function public._voyage_week_month(text, timestamptz) from public, anon, authenticated;
revoke all on function public._voyage_league(int) from public, anon, authenticated;
revoke all on function public._voyage_member_km(bigint, uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public._voyage_form_groups(date) from public, anon, authenticated;
revoke all on function public._voyage_clan_km(bigint, date) from public, anon, authenticated;
revoke all on function public._voyage_position(text, int) from public, anon, authenticated;
revoke all on function public._voyage_home_port(text) from public, anon, authenticated;
revoke all on function public.voyage_tick() from public, anon, authenticated;
revoke all on function public._voyage_settle_month(date) from public, anon, authenticated;
revoke all on function public.voyage_settle_tick() from public, anon, authenticated;
revoke all on function public.get_world_voyage() from public, anon;
grant execute on function public.get_world_voyage() to authenticated;

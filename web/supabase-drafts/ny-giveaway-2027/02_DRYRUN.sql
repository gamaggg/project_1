-- Прогон 01 (розыгрыш «Первый улов 2027») в откатываемой транзакции: миграция → вызовы от игрока и суперадмина →
-- подставной победитель (фаза results) → тот же подсчёт билетов на окне 1–7 декабря 2026 (живые числа) → откат → сверка.
do $dry$
declare
  out text := ''; v_player uuid; v_super uuid; v_catch bigint; r jsonb; v_sql text;
begin
  select p.id into v_player from public.profiles p
   where not coalesce(p.is_blocked,false) and not coalesce(p.is_admin,false) and not coalesce(p.is_super_admin,false)
     and exists (select 1 from public.catches c where c.user_id = p.id) order by (select count(*) from public.catches c where c.user_id = p.id) desc limit 1;
  select id into v_super from public.profiles where is_super_admin limit 1;
  v_sql := $m$
-- Розыгрыш «Первый улов 2027» (07.12.2026, правила: tools/social-week/GIVEAWAY-2027.md).
-- Билет = улов 1–7 января 2027 по местному времени города игрока (public._city_tz, решение владельца 07.12.2026 —
-- тот же расчёт стоит в запросе жребия в GIVEAWAY-2027.md). Не участвуют заблокированные (is_blocked) и организатор
-- (is_super_admin); админы участвуют (решение владельца 07.12.2026). У каждого улова есть фото (catches.photo_url NOT NULL).
-- Таблицу победителей владелец заполняет 8 января руками, после проверки фото. Эта функция ничего не начисляет.
-- Откат: 01_giveaway_ROLLBACK.sql. Прогон: 02_DRYRUN.sql.

create table if not exists public.ny_giveaway_winners (
  place smallint primary key check (place between 1 and 3),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  catch_id bigint not null unique references public.catches(id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.ny_giveaway_winners is 'Розыгрыш «Первый улов 2027»: 3 выигравших улова, заполняет владелец 8.01.2027 (GIVEAWAY-2027.md).';
-- Читается только через ny_giveaway_state (security definer): игрокам прямого доступа нет.
alter table public.ny_giveaway_winners enable row level security;
revoke all on table public.ny_giveaway_winners from public, anon, authenticated;
grant all on table public.ny_giveaway_winners to service_role;

-- Состояние розыгрыша для экрана: фаза по времени города игрока, свои билеты, сколько участников и билетов всего,
-- билеты каждого участника без имён (для расчёта шанса), итоги: фото, ник и билеты победителей.
-- phase: before (до 1.01) · live (1–7.01) · drawing (8.01+, итогов нет) · results (итоги внесены) · over (с 11.01 по городу —
-- владелец 07.12.2026: чип и стикер до конца 10 января — или после конца события).
create or replace function public.ny_giveaway_state()
 returns jsonb
 language plpgsql
 stable
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_today date;
  v_eligible boolean := false;
  v_mine int := 0;
  v_counts int[];
  v_winners jsonb;
  v_phase text;
begin
  v_today := (now() at time zone public._city_tz(public._profile_city(v_uid)))::date;
  select not coalesce(p.is_blocked, false) and not coalesce(p.is_super_admin, false)
    into v_eligible from public.profiles p where p.id = v_uid;

  -- Билеты: тот же отбор, что в запросе жребия (GIVEAWAY-2027.md). Грубое окно по caught_at — только чтобы не читать
  -- всю таблицу; точную дату решает местное время города.
  with jan as (
    select c.user_id, p.is_blocked, p.is_super_admin
    from public.catches c join public.profiles p on p.id = c.user_id
    where c.caught_at >= timestamptz '2026-12-31 00:00+00' and c.caught_at < timestamptz '2027-01-09 00:00+00'
      and (c.caught_at at time zone public._city_tz(p.city))::date between date '2027-01-01' and date '2027-01-07'
  )
  select
    coalesce((select count(*)::int from jan where jan.user_id = v_uid), 0),
    coalesce((select array_agg(n order by n desc) from (
      select count(*)::int n from jan
      where not coalesce(jan.is_blocked, false) and not coalesce(jan.is_super_admin, false)
      group by jan.user_id) t), '{}'),
    -- Итоги: фото, ник и сколько билетов было у победителя; mine — это мой улов (владелец 07.12.2026: показывать
    -- победителей с никами и переходом на улов).
    (select jsonb_agg(jsonb_build_object(
        'place', w.place, 'catch_id', w.catch_id, 'photo_url', c.photo_url, 'name', pr.display_name,
        'tickets', (select count(*) from jan where jan.user_id = w.user_id), 'mine', w.user_id = v_uid) order by w.place)
     from public.ny_giveaway_winners w
     join public.catches c on c.id = w.catch_id
     join public.profiles pr on pr.id = w.user_id)
  into v_mine, v_counts, v_winners;

  v_phase := case
    when now() >= public._ny_end() or v_today > date '2027-01-10' then 'over'
    when v_winners is not null then 'results'
    when v_today < date '2027-01-01' then 'before'
    when v_today <= date '2027-01-07' then 'live'
    else 'drawing'
  end;

  return jsonb_build_object(
    'phase', v_phase,
    'eligible', coalesce(v_eligible, false),
    'my_tickets', v_mine,
    'participants', coalesce(array_length(v_counts, 1), 0),
    'total_tickets', coalesce((select sum(x) from unnest(v_counts) x), 0),
    'counts', to_jsonb(v_counts),
    'winners', coalesce(v_winners, '[]'::jsonb),
    'am_i_winner', exists (select 1 from public.ny_giveaway_winners w where w.user_id = v_uid)
  );
end;
$function$;
revoke all on function public.ny_giveaway_state() from public, anon;
grant execute on function public.ny_giveaway_state() to authenticated;
$m$;
  out := 'md5(mig)=' || md5(v_sql);
  execute v_sql;

  perform set_config('request.jwt.claims', json_build_object('sub', v_player, 'role', 'authenticated')::text, true);
  out := out || E'\n[player] ' || public.ny_giveaway_state()::text;
  perform set_config('request.jwt.claims', json_build_object('sub', v_super, 'role', 'authenticated')::text, true);
  out := out || E'\n[super] ' || public.ny_giveaway_state()::text;
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from public.profiles where is_admin and not coalesce(is_super_admin,false) limit 1), 'role', 'authenticated')::text, true);
  out := out || E'\n[admin] eligible=' || (public.ny_giveaway_state()->>'eligible');
  perform set_config('request.jwt.claims', '', true);
  out := out || E'\n[anon] ' || public.ny_giveaway_state()::text;

  select id into v_catch from public.catches where user_id = v_player order by caught_at desc limit 1;
  insert into public.ny_giveaway_winners(place, user_id, catch_id) values (1, v_player, v_catch);
  perform set_config('request.jwt.claims', json_build_object('sub', v_player, 'role', 'authenticated')::text, true);
  r := public.ny_giveaway_state();
  out := out || E'\n[results] phase=' || (r->>'phase') || ' am_i_winner=' || (r->>'am_i_winner') || ' winners=' || jsonb_array_length(r->'winners')
         || ' photo=' || (left(r->'winners'->0->>'photo_url', 40) is not null) || ' mine=' || (r->'winners'->0->>'mine') || ' name=' || ((r->'winners'->0->>'name') is not null) || ' tickets=' || (r->'winners'->0->>'tickets');

  -- Тот же отбор на окне 1–7 декабря 2026 (что увидели бы игроки, будь розыгрыш сейчас).
  select jsonb_build_object('participants', count(*), 'tickets', sum(n), 'max', max(n), 'counts', jsonb_agg(n order by n desc)) into r from (
    select count(*) n from public.catches c join public.profiles p on p.id = c.user_id
    where not coalesce(p.is_blocked,false) and not coalesce(p.is_super_admin,false)
      and (c.caught_at at time zone public._city_tz(p.city))::date between date '2026-12-01' and date '2026-12-07'
    group by c.user_id) t;
  out := out || E'\n[dec 1-7 window] ' || r::text;

  -- права
  out := out || E'\n[grants] anon_exec=' || has_function_privilege('anon', 'public.ny_giveaway_state()', 'execute')
         || ' auth_exec=' || has_function_privilege('authenticated', 'public.ny_giveaway_state()', 'execute')
         || ' auth_select_table=' || has_table_privilege('authenticated', 'public.ny_giveaway_winners', 'select')
         || ' anon_select_table=' || has_table_privilege('anon', 'public.ny_giveaway_winners', 'select');

  v_sql := $rb$
-- Откат 01_giveaway.sql: убрать функцию и таблицу победителей (вместе с внесёнными итогами).
drop function if exists public.ny_giveaway_state();
drop table if exists public.ny_giveaway_winners;
$rb$;
  execute v_sql;
  out := out || E'\n[rollback] fn gone=' || (to_regprocedure('public.ny_giveaway_state()') is null) || ' table gone=' || (to_regclass('public.ny_giveaway_winners') is null);
  raise exception 'DRYRUN: %', out;
end $dry$;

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

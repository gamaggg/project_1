-- 08.12.2026 «Защита сектора»: таймер таяния на плашке защиты.
-- Отдаёт по сектору то, из чего клиент сам считает обратный отсчёт:
-- сохранённую защиту и момент её записи (territories.defense / defense_at; любой улов
-- на секторе ставит defense_at = now()), сколько суток тает одна молния
-- (_clan_hq_decay_days: 1, а на секторе штаба с «Крепостью» 2/3/5) и уровень Крепости.
-- Только чтение, данные и так открыты (territories читается всеми); _clan_hq_decay_days
-- наружу не выдана, поэтому обёртка SECURITY DEFINER.
set local lock_timeout = '3s';

create or replace function public.sector_defense_state(p_territory_id text)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  select case when t.owner_id is null then null else jsonb_build_object(
    'defense', t.defense,
    'defense_at', t.defense_at,
    'decay_days', public._clan_hq_decay_days(t.id),
    'fort', coalesce((
      select public._clan_project_level(h.clan_id, 'fort')
      from public.clan_hq h
      where h.territory_id = t.id and public._clan_econ_on(h.clan_id)
    ), 0),
    'shield_until', t.shield_until
  ) end
  from public.territories t
  where t.id = p_territory_id and not t.is_deleted;
$function$;

revoke all on function public.sector_defense_state(text) from public;
grant execute on function public.sector_defense_state(text) to anon, authenticated;

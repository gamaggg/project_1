-- hq-sector-stays-09-12: сектор штаба остаётся клану (решение владельца 09.12.2026).
-- Когда игрок уходит из клана (сам или исключён), а штаб клана стоит на его секторе,
-- сектор переходит главе клана. Если ушёл сам глава — тому, кто станет главой
-- (тот же порядок, что в _clan_handover: соруководитель → старейшина → участник, кто раньше вступил).
-- Защита, щит и дата захвата не меняются. Если в клане никого не осталось — ничего не делаем.
-- Триггер назван так, чтобы сработать после clan_members_left_shares (по алфавиту):
-- доли на секторе к этому моменту уже сняты, «сектор забрали» никому не уходит.

create or replace function public._clan_member_left_hq()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_tid text;
  v_next uuid;
begin
  if old.left_at is null and new.left_at is not null then
    select h.territory_id into v_tid
    from public.clan_hq h
    join public.territories t on t.id = h.territory_id
    where h.clan_id = new.clan_id and t.owner_id = new.user_id and not t.is_deleted;
    if v_tid is null then return new; end if;

    select cm.user_id into v_next
    from public.clan_members cm
    where cm.clan_id = new.clan_id and cm.left_at is null and cm.user_id <> new.user_id
    order by array_position(array['leader', 'co_leader', 'elder', 'member'], cm.role), cm.joined_at
    limit 1;
    if v_next is null then return new; end if;

    update public.territories set owner_id = v_next where id = v_tid;
  end if;
  return new;
end;
$function$;

revoke all on function public._clan_member_left_hq() from public, anon, authenticated;

drop trigger if exists clan_members_left_xhq on public.clan_members;
create trigger clan_members_left_xhq
  after update of left_at on public.clan_members
  for each row execute function public._clan_member_left_hq();

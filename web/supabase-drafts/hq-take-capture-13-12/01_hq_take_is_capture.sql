-- 13.12.2026 · Взятие штаба осадой = захват сектора.
-- Было: clan_hq_tick отдавал сектор атакующему, но не писал activity_log 'claim',
-- поэтому битва кланов, сундук, челленджи и достижения видели только улов (+10 м),
-- а не «отбил сектор у другого клана» (+50 м). Обращение #12, catchntravel, B0543.
-- 1) clan_hq_tick пишет 'claim' (как confirm_catch): атакующий, сектор, улов, начавший осаду, прежний хозяин.
-- 2) Доначисление за B0543 (13.12 10:21 UTC): одна запись 'claim' тем же временем.
--    Уведомление «сектор потерян», которое триггер создаст сейчас прежнему хозяину, удаляем:
--    в 13:21 BFC уже получил «штаб пал».
set local lock_timeout = '3s';

CREATE OR REPLACE FUNCTION public.clan_hq_tick()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; n int := 0; v_loot int; v_att_clan bigint; v_enemy public.clans; v_prev_owner uuid; v_catch_id bigint;
begin
  for r in select s.territory_id, s.clan_id, s.attacker_id, s.started_at from public.clan_sieges s where s.ends_at <= now() loop
    select least(1500, floor(coalesce(t.balance, 0) * 0.2))::int into v_loot from public.clan_treasury t where t.clan_id = r.clan_id for update;
    v_loot := coalesce(v_loot, 0);
    select clan_id into v_att_clan from public._my_clan_membership(r.attacker_id);
    if v_loot > 0 then
      perform public._clan_treasury_spend(r.clan_id, v_loot, 'looted', r.attacker_id, r.territory_id);
      if v_att_clan is not null then
        perform public._clan_treasury_add(v_att_clan, floor(v_loot * 0.75)::int, 'loot', r.attacker_id, r.territory_id);
      elsif r.attacker_id is not null then
        update public.profiles set coins = coins + floor(v_loot * 0.75)::int where id = r.attacker_id;
        insert into public.coin_transactions (user_id, amount, reason, label) values (r.attacker_id, floor(v_loot * 0.75)::int, 'clan_hq_loot', 'Добыча при взятии штаба');
      end if;
    end if;
    insert into public.clan_hq_ruins (clan_id, territory_id, by_clan_id, by_user, loot, until)
    values (r.clan_id, r.territory_id, v_att_clan, r.attacker_id, v_loot, now() + interval '24 hours')
    on conflict (clan_id) do update set territory_id = excluded.territory_id, by_clan_id = excluded.by_clan_id, by_user = excluded.by_user,
      loot = excluded.loot, fell_at = now(), until = excluded.until;
    if r.attacker_id is not null then
      select t.owner_id into v_prev_owner from public.territories t where t.id = r.territory_id;
      -- 20.11: the defenders' shield does not pass to the new owner.
      update public.territories set owner_id = r.attacker_id, claimed_at = now(), defense = 1, defense_at = now(), shield_until = null where id = r.territory_id;
      -- 13.12: взятие штаба — это захват сектора: метры битвы/сундука, челленджи, достижения, лента.
      if v_prev_owner is distinct from r.attacker_id then
        select k.id into v_catch_id from public.catches k
          where k.user_id = r.attacker_id and k.territory_id = r.territory_id and k.caught_at <= r.started_at + interval '1 minute'
          order by k.caught_at desc limit 1;
        insert into public.activity_log (user_id, territory_id, kind, catch_id, previous_owner_id)
        values (r.attacker_id, r.territory_id, 'claim', v_catch_id, v_prev_owner);
      end if;
    end if;
    delete from public.clan_hq where territory_id = r.territory_id;
    perform public._clan_notify(cm.user_id, 'clan_hq_fell', r.attacker_id, r.clan_id, jsonb_build_object('territory_id', r.territory_id, 'loot', v_loot))
      from public.clan_members cm where cm.clan_id = r.clan_id and cm.left_at is null;
    -- 20.11: the clan that took it hears too (everyone, the attacker too): the clan whose treasury got the loot.
    if v_att_clan is not null and v_att_clan <> r.clan_id then
      select * into v_enemy from public.clans where id = r.clan_id;
      perform public._clan_notify(cm.user_id, 'clan_hq_taken', r.attacker_id, v_att_clan,
          jsonb_build_object('territory_id', r.territory_id, 'enemy', v_enemy.name, 'enemy_crest', v_enemy.crest,
            'loot', floor(v_loot * 0.75)::int, 'loot_total', v_loot))
        from public.clan_members cm where cm.clan_id = v_att_clan and cm.left_at is null;
    end if;
    n := n + 1;
  end loop;
  return n;
end $function$;

revoke execute on function public.clan_hq_tick() from public, anon, authenticated;

-- Доначисление: B0543, catchntravel, прежний хозяин Лучший (BFC), улов 2655, время падения штаба.
with ins as (
  insert into public.activity_log (user_id, territory_id, kind, catch_id, previous_owner_id, created_at)
  select 'a44d3028-7f05-418e-82b8-84da341bd7ed', 'B0543', 'claim', 2655, '8856b538-854a-4c07-8b2a-b0e75cb461bd', '2026-12-13 10:21:00.264934+00'
  where not exists (select 1 from public.activity_log a where a.territory_id = 'B0543' and a.kind = 'claim' and a.catch_id = 2655)
  returning id
)
select count(*) from ins;
delete from public.notifications n
 where n.kind = 'sector_lost' and n.user_id = '8856b538-854a-4c07-8b2a-b0e75cb461bd' and n.catch_id = 2655;

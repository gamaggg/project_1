-- «Кругосветка»: уведомления clan_voyage_* уходят и в Telegram (как clan_race_*). Тот же триггер, в список добавлены
-- семь видов; остальное без изменений. Откат: 04_telegram_ROLLBACK.sql (прежний список).
create or replace function public.queue_telegram_notification()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if new.kind not in ('sector_lost', 'partner_point_expiry', 'new_follower', 'catch_liked', 'moderation', 'award_granted', 'weekly_result', 'follow_catch',
                      'challenge_completed', 'challenges_week_done', 'challenge_deadline_soon', 'catch_comment', 'comment_reply',
                      'clan_invite', 'clan_join_request', 'clan_join_accepted', 'clan_kicked', 'clan_disbanded',
                      'clan_chest_reward', 'clan_race_result', 'clan_race_overtaken', 'clan_race_finished',
                      'clan_chat_mention', 'referral_joined', 'referral_reward', 'system_alert',
                      'hot_sector_week', 'hot_sector_won', 'legend_gained', 'legend_lost', 'bite_forecast', 'daily_reward_reminder',
                      'sector_attacked', 'support_reply', 'admin_gift', 'geo_bonus', 'catch_edited', 'clan_war_started', 'clan_war_reminder',
                      'catch_species_changed', 'sector_forecast', 'rating_overtaken',
                      'clan_hq_attacked', 'clan_hq_siege', 'clan_hq_saved', 'clan_hq_fell', 'clan_hq_siege_ours', 'clan_hq_siege_broken', 'clan_hq_taken', 'clan_buff_planned',
                      'clan_quest_done', 'clan_project_done', 'clan_item_bought', 'clan_recruit_joined', 'clan_recruit_paid', 'clan_week_digest', 'clan_nudge', 'clan_quest_ready',
                      'ny_greeting', 'ny_advent_reminder',
                      'clan_voyage_country', 'clan_voyage_lap', 'clan_voyage_month', 'clan_voyage_meet', 'clan_voyage_visit', 'clan_voyage_overtake', 'clan_voyage_overtaken') then
    return new;
  end if;

  if new.kind = 'follow_catch' and exists (
    select 1 from public.notifications n
    where n.user_id = new.user_id
      and n.created_at > now() - interval '3 hours'
      and n.id <> new.id
      and n.kind = 'follow_catch'
      and n.actor_id is not distinct from new.actor_id
  ) then
    return new;
  end if;

  insert into public.telegram_outbox (notification_id, chat_id, deliver_after)
  select new.id, p.telegram_id,
    case when new.kind in ('system_alert', 'clan_hq_siege') then now() else public.notification_deliver_after(p.city) end
  from public.profiles p
  where p.id = new.user_id
    and (p.tg_notifications_enabled or new.kind in ('system_alert', 'catch_edited', 'partner_point_expiry'))
    and p.telegram_id is not null
    and p.tg_unreachable_at is null;

  return new;
exception when others then
  return new;
end;
$function$;

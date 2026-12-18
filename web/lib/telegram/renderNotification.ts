// The text and button of one Telegram notification (moved out of app/api/telegram/send-notifications/route.ts
// on 01.12.2026, so the merged Monday message and the before/after preview can use it).
import { voyageNoticeText } from '@/lib/voyage/notice'
import { SITE_URL } from '@/lib/site'
import { pluralSectors, pluralCatches } from '@/lib/format'
import { tn, tnd } from '@/lib/i18n/runtime'
import { localAwardTitle, localChallengeName } from '@/lib/data/dbText'
import { localSpeciesNameLoose } from '@/lib/data/species'
import { asCityId, CITIES, cityForSectorId, type CityId } from '@/lib/data/city'
import { W4_TG_IN } from '@/lib/data/citiesW4'
import { clanWeekDigestText, readClanWeekDigest } from '@/lib/telegram/clanDigest'
import { itemKindWord, itemName } from '@/lib/clan2/itemName'

// «in the city» as the notification texts name it (tg.in…).
const IN_CITY = { batumi: 'tg.inBatumi', moscow: 'tg.inMoscow', spb: 'tg.inSpb', sochi: 'tg.inSochi', tbilisi: 'tg.inTbilisi', kazan: 'tg.inKazan', nnov: 'tg.inNnov', varna: 'tg.inVarna', anapa: 'tg.inAnapa', kyiv: 'tg.inKyiv', odesa: 'tg.inOdesa', yerevan: 'tg.inYerevan', krasnodar: 'tg.inKrasnodar', baku: 'tg.inBaku', ganja: 'tg.inGanja', qusar: 'tg.inQusar', ...W4_TG_IN } as const satisfies Record<CityId, string>

export type ActorRef = { display_name: string | null; public_id: string | null }
export type OwnerRef = { tg_auto_enabled_at: string | null; tg_auto_notice_at: string | null }
export type NotificationRef = {
  kind: string
  created_at?: string | null
  territory_id: string | null
  catch_id: number | null
  user_id: string
  actor_id: string | null
  actor: ActorRef | ActorRef[] | null
  // Filled before rendering for the HQ notices: the attacker's clan in the sector's city ('' — a player with no clan).
  actorClan?: string | null
  owner: OwnerRef | OwnerRef[] | null
  payload: Record<string, unknown> | null
}
// extraButtons: plain link buttons under the main one (an alert's «write to this player» links).
// moreApps: more buttons that open the app (the merged Monday message: the recap, the clan, the battle).
export type Message = { text: string; buttonLabel: string; url: string; extraButtons?: { text: string; url: string }[]; moreApps?: { text: string; url: string }[] }

// The clan notices' emoji (owner, 01.12.2026: «не хватает стикеров»).
const CLAN_EMOJI: Record<string, string> = {
  clan_hq_attacked: '⚔️',
  clan_hq_siege: '🚨',
  clan_hq_saved: '🛡',
  clan_hq_fell: '💥',
  clan_hq_siege_ours: '⚔️',
  clan_hq_siege_broken: '🛡',
  clan_hq_taken: '🏴',
  clan_buff_planned: '📣',
  clan_quest_done: '✅',
  clan_quest_ready: '⏳',
  clan_project_done: '🏗',
  clan_item_bought: '🛒',
  clan_recruit_joined: '👋',
  clan_recruit_paid: '🐟',
  clan_nudge: '🎣',
}

export function first<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value
}

// Text is deliberately flat and factual — these repeat, and a message that
// performs drama every time a sector changes hands wears out fast. The
// button is where the pull lives.
export function renderMessage(notification: NotificationRef): Message | null {
  const actor = first(notification.actor)
  const actorName = actor?.display_name ?? tn('tg.otherAngler')
  const sector = (id: string) => ({ buttonLabel: tn('tg.btnSector'), url: `${SITE_URL}/?territory=${encodeURIComponent(id)}` })
  const catchBtn = (): { buttonLabel: string; url: string } => ({ buttonLabel: tn('tg.btnCatch'), url: `${SITE_URL}/?catch=${notification.catch_id}` })
  const rangeBtn = { buttonLabel: tn('tg.btnRange'), url: SITE_URL }
  const coinsDash = (coins: number | undefined) => (coins ? tn('tg.coinsDash', { coins }) : '')
  switch (notification.kind) {
    case 'sector_lost':
      if (!notification.territory_id) return null
      return { text: tn('tg.sectorLost', { actor: actorName, id: notification.territory_id }), ...sector(notification.territory_id) }
    case 'new_follower':
      if (!actor?.public_id) return null
      return {
        text: tn('tg.newFollower', { actor: actorName }),
        buttonLabel: tn('tg.btnProfile'),
        url: `${SITE_URL}/?user=${encodeURIComponent(actor.public_id)}`,
      }
    case 'catch_liked':
      if (!notification.catch_id) return null
      return { text: tn('tg.catchLiked', { actor: actorName }), ...catchBtn() }
    case 'follow_catch':
      if (!notification.catch_id) return null
      return {
        text: notification.territory_id ? tn('tg.followCatchAt', { actor: actorName, id: notification.territory_id }) : tn('tg.followCatch', { actor: actorName }),
        ...catchBtn(),
      }
    case 'catch_comment':
    case 'comment_reply': {
      if (!notification.catch_id) return null
      const text = notification.payload?.text as string | undefined
      const commentId = notification.payload?.comment_id as number | undefined
      const lead = notification.kind === 'catch_comment' ? tn('tg.commentLead', { actor: actorName }) : tn('tg.replyLead', { actor: actorName })
      return {
        text: text ? tn('tg.withText', { lead, text }) : lead,
        buttonLabel: tn('tg.btnComments'),
        url: `${SITE_URL}/?catch=${notification.catch_id}${commentId ? `&comment=${commentId}` : ''}`,
      }
    }
    case 'system_alert': {
      // For the super admins: stays in Russian, whoever's language is set.
      const text = notification.payload?.text as string | undefined
      if (!text) return null
      // Who it hit (system_health_tick puts up to three players in the payload): a button
      // that opens a chat with each one who has Telegram linked.
      const players = (notification.payload?.players as { name?: string; tg_id?: number | null }[] | undefined) ?? []
      const extraButtons = players
        .filter((p) => typeof p.tg_id === 'number')
        .slice(0, 3)
        .map((p) => ({ text: `Написать: ${p.name ?? 'игрок'}`.slice(0, 60), url: `tg://user?id=${p.tg_id}` }))
      // An anti-abuse freeze (_freeze_user) names the player: open their profile.
      const publicId = notification.payload?.user_public_id as string | undefined
      // A player asked for a city that is not in the game (request_city): a request, not an alarm.
      if (notification.payload?.variant === 'city_request')
        return { text: `🏙 RANGE — просят добавить город\n${text}`, buttonLabel: 'Открыть профиль', url: publicId ? `${SITE_URL}/?user=${encodeURIComponent(publicId)}` : SITE_URL }
      // A rare win (slots jackpot, 3 keys, a legendary box prize — _rare_win_alert, 27.11.2026): news, not an alarm.
      if (notification.payload?.variant === 'rare_win')
        return { text: `🎉 RANGE — крупный выигрыш\n${text}`, buttonLabel: 'Открыть профиль', url: publicId ? `${SITE_URL}/?user=${encodeURIComponent(publicId)}` : SITE_URL }
      if (publicId) return { text: `⚠️ RANGE — тревога\n${text}`, buttonLabel: 'Открыть профиль', url: `${SITE_URL}/?user=${encodeURIComponent(publicId)}`, extraButtons }
      return { text: `⚠️ RANGE — тревога\n${text}`, buttonLabel: 'Открыть RANGE', url: SITE_URL, extraButtons }
    }
    case 'clan_invite':
    case 'clan_join_request':
    case 'clan_join_accepted':
    case 'clan_kicked':
    case 'clan_disbanded': {
      const clanName = notification.payload?.clan_name as string | undefined
      const clanId = notification.payload?.clan_id as number | undefined
      if (!clanName || !clanId) return null
      const vars = { actor: actorName, clan: clanName }
      const text =
        notification.kind === 'clan_invite'
          ? tn('tg.clanInvite', vars)
          : notification.kind === 'clan_join_request'
            ? tn('tg.clanRequest', vars)
            : notification.kind === 'clan_join_accepted'
              ? tn('tg.clanAccepted', vars)
              : notification.kind === 'clan_disbanded'
                ? tn('tg.clanDisbanded', vars)
                : tn('tg.clanKicked', vars)
      const gone = notification.kind === 'clan_kicked' || notification.kind === 'clan_disbanded'
      return {
        text,
        buttonLabel: gone ? tn('tg.btnRange') : tn('tg.btnClan'),
        url: gone ? SITE_URL : `${SITE_URL}/?clan=${clanId}`,
      }
    }
    case 'referral_joined':
      return { text: tn('tg.referralJoined', { actor: actorName }), ...rangeBtn }
    case 'referral_reward':
      return {
        text: tn('tg.referralReward', { actor: actorName }),
        buttonLabel: notification.catch_id ? tn('tg.btnCatch') : tn('tg.btnRange'),
        url: notification.catch_id ? `${SITE_URL}/?catch=${notification.catch_id}` : SITE_URL,
      }
    case 'clan_chat_mention': {
      const clanName = notification.payload?.clan_name as string | undefined
      const clanId = notification.payload?.clan_id as number | undefined
      const text = notification.payload?.text as string | undefined
      if (!clanName || !clanId) return null
      const lead = tn('tg.chatMention', { actor: actorName, clan: clanName })
      return { text: text ? tn('tg.withText', { lead, text }) : lead, buttonLabel: tn('tg.btnChat'), url: `${SITE_URL}/?clanchat=${clanId}` }
    }
    case 'clan_chest_reward': {
      const clanName = notification.payload?.clan_name as string | undefined
      const clanId = notification.payload?.clan_id as number | undefined
      const tier = notification.payload?.tier as number | undefined
      const coins = notification.payload?.coins as number | undefined
      if (!clanName || !clanId || !tier) return null
      return {
        text: tn('tg.chestOpened', { roman: ['I', 'II', 'III', 'IV', 'V'][tier - 1] ?? tier, clan: clanName, coins: coinsDash(coins) }),
        buttonLabel: tn('tg.btnClan'),
        url: `${SITE_URL}/?clan=${clanId}`,
      }
    }
    case 'clan_war_started':
    case 'clan_war_reminder': {
      const clanName = notification.payload?.clan_name as string | undefined
      if (!clanName) return null
      const text =
        notification.kind === 'clan_war_started'
          ? tn('tg.warStarted', { clan: clanName })
          : notification.payload?.slot === 'last'
            ? tn('tg.warReminderLast', { clan: clanName })
            : tn('tg.warReminderStart', { clan: clanName })
      return { text, buttonLabel: tn('tg.btnRace'), url: `${SITE_URL}/?race=1` }
    }
    case 'clan_race_result':
    case 'clan_race_overtaken':
    case 'clan_race_finished': {
      const clanName = notification.payload?.clan_name as string | undefined
      const place = (notification.payload?.place ?? notification.payload?.rank) as number | undefined
      if (!clanName) return null
      const coins = notification.payload?.coins as number | undefined
      const ahead = notification.payload?.ahead as string | undefined
      const placeText = tn('race.place', { rank: place ?? '?' })
      // «Дальний заплыв»: the results carry the week's metres, a passed buoy its metres (payload.buoy).
      const meters = notification.payload?.meters as number | undefined
      const buoy = notification.payload?.buoy as number | undefined
      const text =
        notification.kind === 'clan_race_result' && meters != null
          ? tn('tg.raceResultFar', { clan: clanName, place: placeText, m: meters, coins: coins ? tn('tg.raceCoinsSuffix', { coins }) : '' })
          : notification.kind === 'clan_race_finished' && buoy
            ? tn('tg.raceBuoy', { clan: clanName, m: buoy, coins: coins ?? 0 })
          : notification.kind === 'clan_race_result'
          ? tn('tg.raceResult', {
              clan: clanName,
              place: placeText,
              finished: notification.payload?.finished ? tn('tg.raceFinishedSuffix') : '',
              coins: coins ? tn('tg.raceCoinsSuffix', { coins }) : '',
            })
          : notification.kind === 'clan_race_overtaken'
            ? tn('tg.raceOvertaken', { clan: clanName, place: placeText, ahead: ahead ? tn('tg.raceAhead', { name: ahead }) : '' })
            : tn('tg.raceBoatFinished', { clan: clanName })
      return { text, buttonLabel: tn('tg.btnRace'), url: `${SITE_URL}/?race=1` }
    }
    // The clan update (supabase-drafts/clan-update-06-11/04 and 06): the clan's HQ, its outings, its buildings and the
    // week's summary. The same words as in «Активность» (activity.clan…), the HQ under attack opens its sector.
    case 'clan_hq_attacked':
    case 'clan_hq_siege':
    case 'clan_hq_saved':
    case 'clan_hq_fell':
    case 'clan_hq_siege_ours':
    case 'clan_hq_siege_broken':
    case 'clan_hq_taken':
    case 'clan_buff_planned':
    case 'clan_quest_done':
    case 'clan_quest_ready':
    case 'clan_project_done':
    case 'clan_item_bought':
    case 'clan_recruit_joined':
    case 'clan_recruit_paid':
    case 'clan_nudge': {
      const p = notification.payload ?? {}
      const clan = typeof p.clan_name === 'string' ? p.clan_name : ''
      const clanId = Number(p.clan_id ?? 0)
      if (!clan || !clanId) return null
      const n = (k: string) => Number(p[k] ?? 0) || 0
      const id = String(p.territory_id ?? notification.territory_id ?? '')
      const who = actor?.display_name ?? tn('activity.someone')
      const project = typeof p.project === 'string' ? tnd(`clan2.project.${p.project}.name`) : String(p.name ?? '')
      // Who attacks the HQ (owner, 13.11): the attacker's clan, or the player when they have none; nothing when unknown.
      const by = notification.actorClan ? tn('activity.clanHqByClan', { clan: notification.actorClan }) : notification.actorClan === '' && actor?.display_name ? tn('activity.clanHqBySolo', { name: actor.display_name }) : ''
      const took = notification.actorClan ? tn('activity.clanHqTookClan', { clan: notification.actorClan }) : notification.actorClan === '' && actor?.display_name ? tn('activity.clanHqTookSolo', { name: actor.display_name }) : ''
      const withBy = (line: string, extra: string) => (extra ? `${extra}\n${line}` : line)
      const enemy = typeof p.enemy === 'string' ? p.enemy : ''
      const item = typeof p.item === 'string' ? p.item : ''
      const itemKind = item ? itemKindWord(item) : null
      const lines: Record<string, [string, string?]> = {
        clan_hq_attacked: [tn('activity.clanHqAttacked', { clan }), withBy(tn('activity.clanHqAttackedSub', { id, n: n('defense') }), by)],
        clan_hq_siege: [tn('activity.clanHqSiege', { clan }), withBy(tn('activity.clanHqSiegeSub', { id, m: n('minutes') || 90 }), by)],
        clan_hq_saved: [tn('activity.clanHqSaved', { name: who, clan })],
        clan_hq_fell: [tn('activity.clanHqFell', { clan }), withBy(tn('activity.clanHqFellSub', { n: n('loot') }), took)],
        // 20.11: the attacker's clan (hq-attackers-20-11); `enemy` is the HQ's clan.
        clan_hq_siege_ours: [tn('activity.clanHqSiegeOurs', { name: who, enemy }), tn('activity.clanHqSiegeOursSub', { id, m: n('minutes') || 90, enemy })],
        clan_hq_siege_broken: [tn('activity.clanHqSiegeBroken', { enemy }), tn('activity.clanHqSiegeBrokenSub', { id, name: who })],
        clan_hq_taken: [tn('activity.clanHqTaken', { clan, enemy }), n('loot') > 0 ? tn('activity.clanHqTakenSub', { name: who, id, n: n('loot'), total: n('loot_total') || n('loot'), enemy }) : tn('activity.clanHqTakenSubNoLoot', { name: who, id })],
        clan_buff_planned: [tn('activity.clanBuff', { clan }), tn('activity.clanBuffSub')],
        clan_quest_done: [tn('activity.clanQuestDone', { clan }), tn('activity.clanQuestDoneSub', { n: n('reward') })],
        clan_quest_ready: [tn('activity.clanQuestReady', { clan }), tn('activity.clanQuestReadySub', { n: n('reward') })],
        clan_project_done: [tn('activity.clanProjectDone', { name: project, n: n('level') })],
        clan_item_bought: [itemKind ? tn('activity.clanItemBoughtKind', { clan, what: itemKind, name: itemName(item) }) : tn('activity.clanItemBought', { clan, name: item ? itemName(item) : String(p.name ?? '') })],
        clan_recruit_joined: [tn('activity.clanRecruitJoined', { name: who, clan })],
        clan_recruit_paid: [tn('activity.clanRecruitPaid', { name: who, n: n('amount') || 100 })],
        clan_nudge: [tn('clan2.activity.nudge', { name: who }), tn('clan2.activity.nudgeSub', { clan })],
      }
      const [title, sub] = lines[notification.kind]
      const toSector = (notification.kind === 'clan_hq_attacked' || notification.kind === 'clan_hq_siege' || notification.kind === 'clan_hq_siege_ours') && id
      // An emoji in front and the details as their own paragraph (owner, 01.12.2026). Here and not in the shared
      // activity.* words, so the «Активность» feed in the app stays as it is.
      const head = `${CLAN_EMOJI[notification.kind] ?? '🏳️'} ${title}`
      return {
        text: sub ? `${head}\n\n${sub}` : head,
        ...(toSector ? sector(id) : { buttonLabel: tn('tg.btnClan'), url: `${SITE_URL}/?clan=${clanId}` }),
      }
    }
    case 'clan_week_digest': {
      const d = readClanWeekDigest(notification.payload)
      const clanId = Number(notification.payload?.clan_id ?? 0)
      if (!d || !clanId) return null
      return { text: clanWeekDigestText(d), buttonLabel: tn('tg.btnClan'), url: `${SITE_URL}/?clan=${clanId}` }
    }
    case 'moderation': {
      const coinsRemoved = notification.payload?.coinsRemoved as number | undefined
      const suffix = coinsRemoved ? tn('tg.modSuffix', { n: coinsRemoved }) : ''
      return notification.territory_id
        ? { text: tn('tg.modAt', { id: notification.territory_id, suffix }), ...sector(notification.territory_id) }
        : { text: tn('tg.modOne', { suffix }), ...rangeBtn }
    }
    case 'award_granted': {
      const title = notification.payload?.title as string | undefined
      const coins = notification.payload?.coins as number | undefined
      if (!title) return null
      const key = notification.payload?.key === true
      return { text: tn('tg.award', { title: localAwardTitle(title), coins: coinsDash(coins) + (key ? tn('tg.keyDash') : '') }), buttonLabel: tn('tg.btnProfile'), url: SITE_URL }
    }
    case 'weekly_result': {
      const rank = notification.payload?.rank as number | undefined
      const sectors = (notification.payload?.sectors as number | undefined) ?? 0
      const catches = (notification.payload?.catches as number | undefined) ?? 0
      if (!rank) return null
      return {
        text: tn('tg.weekly', { rank, sectors: `${sectors} ${pluralSectors(sectors)}`, catches: `${catches} ${pluralCatches(catches)}` }),
        buttonLabel: tn('tg.btnRecap'),
        url: `${SITE_URL}/?lastweek=1`,
      }
    }
    case 'challenge_completed': {
      const title = notification.payload?.title as string | undefined
      const coins = notification.payload?.coins as number | undefined
      if (!title) return null
      return {
        text: tn('tg.challengeDone', { title: localChallengeName(title), coins: coinsDash(coins) }),
        buttonLabel: tn('tg.btnChallenges'),
        url: `${SITE_URL}/?challenges=1`,
      }
    }
    case 'challenges_week_done': {
      const coins = notification.payload?.coins as number | undefined
      return {
        text: tn('tg.challengesAll', { coins: coins ? tn('tg.coinsSpace', { coins }) : '' }),
        buttonLabel: tn('tg.btnChallenges'),
        url: `${SITE_URL}/?challenges=1`,
      }
    }
    case 'challenge_deadline_soon': {
      const hours = (notification.payload?.hours as number | undefined) ?? 48
      return { text: tn('tg.challengeDeadline', { hours }), buttonLabel: tn('tg.btnChallenges'), url: `${SITE_URL}/?challenges=1` }
    }
    case 'hot_sector_week': {
      const sectors = (notification.payload?.sectors as string[] | undefined) ?? []
      if (!sectors.length) return null
      const city = tn(IN_CITY[cityForSectorId(sectors[0])])
      return { text: tn('tg.hotWeek', { city, sectors: sectors.join(tn('tg.and')) }), ...sector(sectors[0]) }
    }
    case 'hot_sector_won': {
      const coins = (notification.payload?.coins as number | undefined) ?? 100
      if (!notification.territory_id) return null
      return { text: tn('tg.hotWon', { id: notification.territory_id, coins }), buttonLabel: tn('tg.btnProfile'), url: SITE_URL }
    }
    case 'legend_gained': {
      const n = (notification.payload?.catches as number | undefined) ?? 0
      if (!notification.territory_id) return null
      return { text: tn('tg.legendGained', { id: notification.territory_id, catches: `${n} ${pluralCatches(n)}` }), ...sector(notification.territory_id) }
    }
    // Кругосветка (supabase-drafts/voyage): те же слова, что в «Активности», кнопка открывает глобус.
    case 'clan_voyage_country':
    case 'clan_voyage_lap':
    case 'clan_voyage_month':
    case 'clan_voyage_meet':
    case 'clan_voyage_visit':
    case 'clan_voyage_overtake':
    case 'clan_voyage_overtaken': {
      const text = voyageNoticeText(notification.kind, (notification.payload ?? {}) as Record<string, unknown>)
      return text ? { text, buttonLabel: tn('voyage.btnOpen'), url: `${SITE_URL}/?race=1&voyage=1` } : null
    }
    case 'rating_overtaken': {
      const rank = notification.payload?.rank as number | undefined
      if (!rank) return null
      return {
        text: tn('tg.ratingOvertaken', { rank, ahead: actor?.display_name ? tn('tg.ratingAhead', { name: actor.display_name }) : '' }),
        buttonLabel: tn('tg.btnRating'),
        url: `${SITE_URL}/?rating=1`,
      }
    }
    case 'legend_lost':
      if (!notification.territory_id) return null
      return { text: tn('tg.legendLost', { actor: actorName, id: notification.territory_id }), ...sector(notification.territory_id) }
    case 'admin_gift': {
      // A super admin's gift (admin_gift): their message if they wrote one,
      // then what was given.
      const coins = Number(notification.payload?.coins ?? 0)
      const spins = Number(notification.payload?.spins ?? 0)
      const note = typeof notification.payload?.note === 'string' ? notification.payload.note : ''
      const amounts = [coins > 0 ? `+${tn('common.coins', { count: coins })}` : null, spins > 0 ? tn('tg.bonusSpins', { count: spins }) : null].filter(Boolean).join(tn('tg.and'))
      if (!amounts) return null
      return { text: note ? tn('tg.giftWithNote', { note, amounts }) : tn('tg.gift', { amounts }), ...rangeBtn }
    }
    case 'support_reply': {
      // A nudge into the support chat, not the answer itself (decided 06.10).
      const ticketId = notification.payload?.ticket_id as number | undefined
      return { text: tn('tg.supportReply'), buttonLabel: tn('tg.btnGo'), url: ticketId ? `${SITE_URL}/?support=${ticketId}` : SITE_URL }
    }
    case 'sector_attacked': {
      if (!notification.territory_id) return null
      const defense = Number(notification.payload?.defense ?? 0)
      // Under a shield (24.11) the armor can reach 0, but the sector is taken only after the shield ends.
      const shieldUntil = Date.parse(String(notification.payload?.shield_until ?? ''))
      const down = Number.isFinite(shieldUntil) && shieldUntil > Date.now() ? 'tg.attackedDownShield' : 'tg.attackedDown'
      return {
        text: tn(defense > 0 ? 'tg.attacked' : down, { actor: actorName, id: notification.territory_id, defense }),
        ...sector(notification.territory_id),
      }
    }
    case 'bite_forecast': {
      const score = notification.payload?.score as number | undefined
      const city = tn(IN_CITY[asCityId(notification.payload?.city)])
      const from = notification.payload?.from as string | undefined
      const to = notification.payload?.to as string | undefined
      if (!score) return null
      return {
        text: tn('tg.forecast', {
          city,
          quality: score >= 5 ? tn('tg.forecastGreat') : tn('tg.forecastGood'),
          score,
          best: from && to ? tn('tg.forecastBest', { from, to }) : '',
        }),
        buttonLabel: tn('tg.btnForecast'),
        url: SITE_URL,
      }
    }
    case 'sector_forecast': {
      // «Завтра утром хороший клёв у твоего сектора» (forecast-alert → queue_sector_forecast).
      const score = notification.payload?.score as number | undefined
      const from = notification.payload?.from as string | undefined
      const to = notification.payload?.to as string | undefined
      if (!score || !from || !to || !notification.territory_id) return null
      return {
        text: tn('tg.sectorForecast', {
          id: notification.territory_id,
          quality: score >= 5 ? tn('tg.forecastGreat') : tn('tg.forecastGood'),
          score,
          from,
          to,
        }),
        ...sector(notification.territory_id),
      }
    }
    case 'geo_bonus': {
      // «Где это?»'s quest done: a catch in the day's panorama sector.
      const coins = Number(notification.payload?.coins ?? 50)
      return {
        text: tn('tg.geoBonus', { id: notification.territory_id ?? '', coins: tn('common.coins', { count: coins }) }),
        buttonLabel: tn('tg.btnRange'),
        url: `${SITE_URL}/?geo=1`,
      }
    }
    case 'ny_greeting': {
      // Новый год: поздравление 31 декабря с мини-итогами года (ny_greeting_tick).
      const catches = Number(notification.payload?.catches ?? 0)
      const sectors = Number(notification.payload?.sectors ?? 0)
      const species = Number(notification.payload?.species ?? 0)
      return {
        text: catches > 0 ? tn('ny.tgGreeting', { catches: `${catches} ${pluralCatches(catches)}`, sectors: `${sectors} ${pluralSectors(sectors)}`, species }) : tn('ny.tgGreetingNew'),
        buttonLabel: tn('ny.tgBtnYear'),
        url: `${SITE_URL}/?year=1`,
      }
    }
    case 'ny_advent_reminder': {
      // Новый год: пока ежедневная награда на паузе, в 19:00 «дверца ждёт» (remind_daily_rewards, 10_daily_pause.sql).
      const day = Number(notification.payload?.day ?? 0)
      return {
        text: tn('ny.tgDoorReminder', { n: day > 0 ? 4 + day : '' }),
        buttonLabel: tn('ny.tgBtnDoor'),
        url: `${SITE_URL}/?advent=1`,
      }
    }
    case 'catch_species_changed': {
      // An admin corrected the species of this player's catch (admin_edit_catch).
      if (!notification.catch_id) return null
      const delta = Number(notification.payload?.coins ?? 0)
      return {
        text: tn('tg.speciesChanged', {
          id: notification.territory_id ?? '',
          from: localSpeciesNameLoose(String(notification.payload?.from ?? '')),
          to: localSpeciesNameLoose(String(notification.payload?.to ?? '')),
          coins: delta ? tn('tg.speciesChangedCoins', { delta: `${delta > 0 ? '+' : '−'}${Math.abs(delta)}` }) : '',
        }),
        buttonLabel: tn('tg.btnCatch'),
        url: `${SITE_URL}/?catch=${notification.catch_id}`,
      }
    }
    case 'catch_edited': {
      // Super admins: a player changed the numbers of their catch (edit_my_catch).
      // Stays in Russian — the super admin reads Russian.
      if (!notification.catch_id) return null
      const changes = Array.isArray(notification.payload?.changes) ? (notification.payload.changes as string[]).join('; ') : ''
      const species = notification.payload?.species as string | undefined
      return {
        text: `✏️ ${actorName} изменил улов${species ? ` (${species})` : ''}${notification.territory_id ? ` на секторе ${notification.territory_id}` : ''}${changes ? `: ${changes}` : ''}`,
        buttonLabel: 'Посмотреть улов',
        url: `${SITE_URL}/?catch=${notification.catch_id}`,
      }
    }
    case 'partner_point_expiry': {
      // Super admins (supabase-drafts/partner-expiry-20-11): a partner's marker leaves the map in under a day
      // («soon»), then it has left («gone»). Russian only, like the other admin notices.
      const p = notification.payload ?? {}
      const name = typeof p.name === 'string' ? p.name : ''
      const endsAt = typeof p.ends_at === 'string' ? new Date(p.ends_at) : null
      if (!name || !endsAt || Number.isNaN(endsAt.getTime())) return null
      const tz = typeof p.tz === 'string' ? p.tz : 'Europe/Moscow'
      const city = CITIES[asCityId(p.city)]?.name ?? ''
      const when = new Intl.DateTimeFormat('ru-RU', { timeZone: tz, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(endsAt).replace(',', ' в')
      const zone = tz === 'Asia/Tbilisi' ? 'по Тбилиси' : 'по Москве'
      const where = city ? ` (${city})` : ''
      const text =
        p.stage === 'gone'
          ? `🏁 Метка партнёра «${name}»${where} пропала с карты: срок кончился ${when} ${zone}.\nЧтобы вернуть, продли срок в «Управление» → «Точки партнёров».`
          : `⏳ Метка партнёра «${name}»${where} пропадёт с карты ${when} ${zone} — меньше чем через сутки.\nЧтобы оставить, продли срок в «Управление» → «Точки партнёров».`
      return { text, buttonLabel: 'Открыть RANGE', url: SITE_URL }
    }
    case 'daily_reward_reminder': {
      const day = notification.payload?.day as number | undefined
      const coins = notification.payload?.coins as number | undefined
      return {
        text: tn('tg.dailyReminder', { day: day ? tn('tg.dailyDay', { day }) : '', coins: coinsDash(coins) }),
        buttonLabel: tn('tg.btnReward'),
        url: SITE_URL,
      }
    }
    default:
      // Kind that isn't wired up yet — the queueing trigger already filters
      // these out, so reaching here means the two lists drifted apart; drop
      // the row rather than send nothing in a loop.
      return null
  }
}

// The Monday morning trio (owner, 01.12.2026: one message instead of three): the player's place in the week's
// rating, the clan's chest and the clan battle's result. All three are made late on Sunday and held until 08:00,
// so they come due together; send-notifications claims them as one and sends this. A player in clans of two
// cities gets a chest and a battle line for each. Returns null when there is nothing to say.
export const WEEK_PACK_KINDS = ['weekly_result', 'clan_chest_reward', 'clan_race_result'] as const

export function renderWeekPack(list: NotificationRef[]): Message | null {
  const order = (k: string) => WEEK_PACK_KINDS.indexOf(k as (typeof WEEK_PACK_KINDS)[number])
  const lines: string[] = []
  const buttons: { text: string; url: string }[] = []
  for (const n of [...list].sort((a, b) => order(a.kind) - order(b.kind))) {
    const m = renderMessage(n)
    if (!m) continue
    if (n.kind === 'weekly_result') {
      const p = n.payload ?? {}
      const sectors = Number(p.sectors ?? 0) || 0
      const catches = Number(p.catches ?? 0) || 0
      lines.push(tn('tg.weekPackPlace', { rank: Number(p.rank), sectors: `${sectors} ${pluralSectors(sectors)}`, catches: `${catches} ${pluralCatches(catches)}` }))
    } else {
      lines.push(m.text)
    }
    if (!buttons.some((b) => b.url === m.url)) buttons.push({ text: m.buttonLabel, url: m.url })
  }
  if (!lines.length) return null
  const [main, ...rest] = buttons
  return { text: `${tn('tg.weekPackTitle')}\n\n${lines.join('\n\n')}`, buttonLabel: main.text, url: main.url, moreApps: rest }
}

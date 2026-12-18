'use client'

import { isVoyageKind, voyageNoticeText } from '@/lib/voyage/notice'
import { VOYAGE_OPEN_FLAG } from '@/lib/voyage/text'
import { itemKindWord, itemName } from '@/lib/clan2/itemName'
import { SkeletonRows } from '@/components/app-shell/Skeleton'
import { useEffect, useMemo, useState } from 'react'
import { useActivity, useCityFeed, useMarkNotificationsRead } from '@/lib/supabase/queries'
import type { CityId } from '@/lib/data/city'
import type { ActivityEntry } from '@/lib/data/types'
import { CATEGORY_GRADIENT, KIND_LABEL, localSpeciesNameLoose } from '@/lib/data/species'
import { formatCatchMeta, formatWhen, pluralSectors, pluralCatches } from '@/lib/format'
import { FishIcon } from '@/components/app-shell/icons'
import { CoinIcon } from '@/components/app-shell/CoinIcon'
import { PullIndicator, pullShift, usePullToRefresh } from '@/components/app-shell/PullToRefresh'
import { AwardFeedIcon, FeedIcon, FEED_ICONS } from '@/components/app-shell/ActivityIcons'
import { useT } from '@/lib/i18n'
import { thumbUrl } from '@/lib/supabase/imageUrl'
import { ClanCrest } from '@/components/app-shell/ClanCrest'
import { CLAN_ROLE_LABEL, type ClanRole } from '@/lib/data/clanLevels'
import { tn } from '@/lib/i18n'
import { currentLocale } from '@/lib/i18n/runtime'
import { localAwardSubtitle, localAwardTitle, localChallengeName } from '@/lib/data/dbText'

// «Все» — your own notifications plus every fisher's catches in your city;
// «Друзья» — catches by people you follow; «Мои сектора» — your sectors.
type Filter = 'all' | 'friends' | 'mine'

// A run of one fisher's catches on one sector — consecutive in the feed,
// each under SERIES_GAP_MS from the next — shows as a single line instead of
// a wall of near-identical rows (one active angler used to fill a screen).
type CatchSeries = { seriesId: string; items: ActivityEntry[] }
const SERIES_GAP_MS = 3 * 60 * 60_000

function groupSeries(list: ActivityEntry[]): (ActivityEntry | CatchSeries)[] {
  const out: (ActivityEntry | CatchSeries)[] = []
  let run: ActivityEntry[] = []
  const flush = () => {
    if (run.length >= 2) out.push({ seriesId: `series:${run[0].id}`, items: run })
    else out.push(...run)
    run = []
  }
  for (const a of list) {
    const prev = run[run.length - 1]
    const joins =
      !!prev &&
      a.kind === 'catch' &&
      prev.userId === a.userId &&
      prev.territoryId === a.territoryId &&
      new Date(prev.createdAt).getTime() - new Date(a.createdAt).getTime() < SERIES_GAP_MS
    if (joins) {
      run.push(a)
      continue
    }
    flush()
    if (a.kind === 'catch' && a.territoryId) run = [a]
    else out.push(a)
  }
  flush()
  return out
}

function pluralFish(n: number): string {
  return tn('plural.fishCount', { count: n })
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })
}

function CatchSeriesRow({
  series,
  unread,
  expanded,
  onToggle,
  onOpenUser,
  onOpenTerritory,
  onOpenPhoto,
}: {
  series: CatchSeries
  unread: boolean
  expanded: boolean
  onToggle: () => void
  onOpenUser: (id: string) => void
  onOpenTerritory: (id: string) => void
  onOpenPhoto: (catchId: number) => void
}) {
  const newest = series.items[0]
  const oldest = series.items[series.items.length - 1]
  const n = series.items.length
  const claimed = series.items.some((i) => i.claimed)
  const counts = new Map<string, number>()
  for (const i of series.items) {
    const name = (i.speciesName ?? tn('activity.fishLower')).toLowerCase()
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const species = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, c]) => (c > 1 ? `${name} ×${c}` : name))
    .join(' · ')
  // "Сегодня · 08:30–10:06" when the run fits in one day, else just when it ended.
  const newestWhen = formatWhen(newest.createdAt)
  const sameDay = new Date(newest.createdAt).toDateString() === new Date(oldest.createdAt).toDateString()
  const when = sameDay && newestWhen.includes(' · ') ? `${newestWhen.split(' · ')[0]} · ${clock(oldest.createdAt)}–${clock(newest.createdAt)}` : newestWhen

  return (
    <div className="activity-item activity-series">
      <div className="avatar" style={{ background: 'var(--blue)' }}>
        {newest.avatarUrl ? <img src={thumbUrl(newest.avatarUrl, 96)} alt="" loading="lazy" decoding="async" /> : newest.who.slice(0, 1)}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>
          <button className="activity-who-btn" onClick={() => onOpenUser(newest.userId)}>
            {newest.who}
          </button>{' '}
          {claimed ? tn('activity.caughtClaimed', { fish: pluralFish(n) }) : tn('activity.caught', { fish: pluralFish(n) })}
        </div>
        {newest.territoryId && (
          <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>
            <button className="activity-who-btn" onClick={() => onOpenTerritory(newest.territoryId!)}>
              {tn('activity.territoryN', { id: newest.territoryId })}
            </button>
            {newest.territoryKind ? ` · ${KIND_LABEL[newest.territoryKind]}` : ''}
          </div>
        )}
        <div className="activity-series-species">{species}</div>
        <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {unread && <span className="unread-dot" />}
          {when}
          <button className="activity-series-toggle" onClick={onToggle} aria-expanded={expanded}>
            {expanded ? tn('activity.collapse') : tn('activity.showAll', { count: n })}
          </button>
        </div>
        {expanded && (
          <div className="activity-series-list">
            {series.items.map((i) => {
              const meta = formatCatchMeta(i.lengthCm, i.weightKg)
              return (
                <button key={i.id} className="activity-series-catch tap-scale" onClick={() => i.catchId && onOpenPhoto(i.catchId)}>
                  <span className="fish-thumb" style={{ width: 36, height: 36, borderRadius: 10, background: i.photoUrl ? undefined : CATEGORY_GRADIENT[i.speciesCategory ?? 'marine'] }}>
                    {i.photoUrl ? <img src={thumbUrl(i.photoUrl, 96)} alt="" loading="lazy" decoding="async" /> : <FishIcon size={14} />}
                  </span>
                  <span className="activity-series-catch-text">
                    <b>{i.speciesName ?? tn('guest.fish')}</b>
                    {meta ? ` · ${meta}` : ''}
                    {i.claimed ? tn('activity.claimedTag') : ''}
                  </span>
                  <span className="activity-series-catch-time">{clock(i.createdAt)}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
      <button className="activity-series-thumbs" onClick={() => newest.catchId && onOpenPhoto(newest.catchId)} aria-label={tn('activity.openLast')}>
        {series.items.slice(0, 3).map((t, idx) => (
          <span
            key={t.id}
            className="fish-thumb"
            style={{ left: idx * 10, zIndex: 3 - idx, background: t.photoUrl ? undefined : CATEGORY_GRADIENT[t.speciesCategory ?? 'marine'] }}
          >
            {t.photoUrl ? <img src={thumbUrl(t.photoUrl, 160)} alt="" loading="lazy" decoding="async" /> : <FishIcon size={16} />}
          </span>
        ))}
      </button>
    </div>
  )
}

// Splitting on a capturing group keeps the URLs themselves in the result
// array at the odd indices (a plain JS quirk of String.split with a
// capturing regex) — cheaper and more reliable than re-testing a stateful
// global regex per part.
function linkifyBody(text: string) {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="announcement-link">
        {part}
      </a>
    ) : (
      part
    )
  )
}

export function ActivityScreen({
  active,
  city,
  onOpenUser,
  onOpenTerritory,
  onOpenPhoto,
  onOpenClan,
  onOpenRating,
  onOpenOwnAwards,
  onOpenLastWeek,
  onOpenChallenges,
  onOpenRace,
  onOpenClanChat,
  onOpenShop,
  onOpenMap,
  onOpenFaq,
  onOpenNewYear,
}: {
  // This screen stays mounted while other tabs are on top of it, so being
  // rendered says nothing about being looked at — and marking notifications
  // read is exactly the kind of thing that must only happen when it is.
  active: boolean
  // Whose catches fill the «Все» tab — the player's city.
  city: CityId
  onOpenUser: (id: string) => void
  onOpenTerritory: (id: string) => void
  onOpenPhoto: (catchId: number, commentId?: number | null) => void
  onOpenClan: (id: number) => void
  onOpenRating: () => void
  onOpenOwnAwards: () => void
  onOpenLastWeek: () => void
  onOpenChallenges: () => void
  onOpenRace: () => void
  onOpenClanChat: (clanId: number) => void
  onOpenShop?: () => void
  onOpenMap?: () => void
  onOpenFaq?: (ticketId?: number | null) => void
  // Новый год: экран события (календарь, «Мой год в RANGE»).
  onOpenNewYear?: () => void
}) {
  const tr = useT()
  const { data: activity = [], isLoading, isSuccess, refetch: refetchActivity } = useActivity()
  const { data: cityFeed = [], refetch: refetchCityFeed } = useCityFeed(city)
  // Pulled down from the top: the notifications and the city's catches again.
  const { ref: ptrRef, pull, dragging, refreshing } = usePullToRefresh(() => Promise.all([refetchActivity(), refetchCityFeed()]))
  const markRead = useMarkNotificationsRead()
  const [filter, setFilter] = useState<Filter>('all')
  // Opening the screen is what marks things read, but the dots have to stay
  // visible for this visit or "what's new" would vanish before it could be
  // read — hence a snapshot taken once per visit, rather than rendering live
  // state.
  const [unreadIds, setUnreadIds] = useState<Set<string>>(new Set())
  const [snapshotTaken, setSnapshotTaken] = useState(false)
  // Bumped whenever something unread was just shown — the effect below
  // marks it read on the server once per bump.
  const [markRound, setMarkRound] = useState(0)
  // Every screen in this shell stays mounted for the app's whole lifetime
  // (see the `active` prop note above), so without this, "once" above would
  // really mean once ever — leave the tab and come back and the dots from
  // the very first visit would still be sitting there, never re-snapshotted,
  // however many times you actually revisit.
  // Adjusted during render rather than in effects: a new visit resets the
  // snapshot, and the snapshot is taken in the same pass the feed becomes
  // visible — no frame with stale dots in between. `needsSnapshot` carries
  // the reset into this same pass (the state itself only updates next pass).
  const [prevActive, setPrevActive] = useState(active)
  let needsSnapshot = !snapshotTaken
  if (active !== prevActive) {
    setPrevActive(active)
    if (active) {
      setSnapshotTaken(false)
      needsSnapshot = true
    }
  }
  if (active && isSuccess) {
    if (needsSnapshot) {
      const unread = activity.filter((a) => a.unread).map((a) => a.id)
      setSnapshotTaken(true)
      setUnreadIds(new Set(unread))
      if (unread.length) setMarkRound((r) => r + 1)
    } else {
      // Arrived while the screen is open (realtime): it gets its dot and is
      // marked read too, or the tab badge would keep counting it.
      const fresh = activity.filter((a) => a.unread && !unreadIds.has(a.id)).map((a) => a.id)
      if (fresh.length) {
        setUnreadIds(new Set([...unreadIds, ...fresh]))
        setMarkRound((r) => r + 1)
      }
    }
  }
  // Marking read talks to the server, so that part stays an effect. Keyed on
  // the round, not on a "done" flag: an earlier version kept such a flag in a
  // ref that the render-phase reset never cleared, so only the first visit of
  // a session ever marked anything read and the tab badge stuck.
  useEffect(() => {
    if (markRound) markRead.mutate()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per round; markRead is a new object every render
  }, [markRound])

  const list = useMemo(() => {
    if (filter === 'mine') return activity.filter((a) => a.mine)
    // follow_catch notifications — the only 'catch' kind in the personal feed.
    if (filter === 'friends') return activity.filter((a) => a.kind === 'catch')
    // A catch that's already a notification (a friend's catch, the one that
    // took your sector) shows once, as the notification — it can be unread.
    const known = new Set(activity.map((a) => a.catchId).filter((id): id is number => id !== null))
    return [...activity, ...cityFeed.filter((c) => !known.has(c.catchId!))].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  }, [filter, activity, cityFeed])
  const display = useMemo(() => groupSeries(list), [list])
  const [expandedSeries, setExpandedSeries] = useState<Set<string>>(() => new Set())
  // Announcements are global, so the feed is never literally empty — without
  // this, someone who has never had a single notification would still fall
  // past the empty state and just see RANGE's own posts with no idea what
  // this screen is for.
  const hasPersonal = activity.some((a) => a.kind !== 'announcement') || cityFeed.length > 0

  return (
    <div className="screen-inner" ref={ptrRef} style={pullShift(pull, dragging)}>
      <PullIndicator pull={pull} refreshing={refreshing} />
      <div className="page-title">{tn('activity.title')}</div>
      <div className="page-sub">{tn('activity.sub')}</div>
      <div className="filter-row">
        <div className={`filter-chip${filter === 'all' ? ' active' : ''}`} onClick={() => setFilter('all')}>
          {tn('terr.filterAll')}
        </div>
        <div className={`filter-chip${filter === 'friends' ? ' active' : ''}`} onClick={() => setFilter('friends')}>
          {tn('terr.friends')}
        </div>
        <div className={`filter-chip${filter === 'mine' ? ' active' : ''}`} onClick={() => setFilter('mine')}>
          {tn('profile.myTerritories')}
        </div>
      </div>
      {/* Keyed by the filter, so a new tab deals its rows in again. */}
      <div key={filter} className="activity-list">
        {!isLoading && !hasPersonal && filter === 'all' && (
          <div style={{ padding: '22px 20px 26px', textAlign: 'center' }}>
            <div style={{ fontSize: 14.5, fontWeight: 800 }}>{tn('activity.quiet')}</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-soft)', marginTop: 8, lineHeight: 1.5 }}>
              {tn('activity.quietText')}
            </div>
            <button
              className="btn-secondary tap-scale"
              style={{ width: 'auto', display: 'inline-flex', padding: '10px 20px', fontSize: 13.5, marginTop: 16 }}
              onClick={onOpenRating}
            >
              {tn('activity.findAnglers')}
            </button>
          </div>
        )}
        {isLoading ? (
          <SkeletonRows count={6} thumb={40} round />
        ) : list.length ? (
          display.map((a) => {
            if ('items' in a) {
              return (
                <CatchSeriesRow
                  key={a.seriesId}
                  series={a}
                  unread={a.items.some((i) => unreadIds.has(i.id))}
                  expanded={expandedSeries.has(a.seriesId)}
                  onToggle={() =>
                    setExpandedSeries((prev) => {
                      const next = new Set(prev)
                      if (next.has(a.seriesId)) next.delete(a.seriesId)
                      else next.add(a.seriesId)
                      return next
                    })
                  }
                  onOpenUser={onOpenUser}
                  onOpenTerritory={onOpenTerritory}
                  onOpenPhoto={(id) => onOpenPhoto(id)}
                />
              )
            }
            if (a.kind === 'announcement') {
              return (
                <div className="activity-item" key={a.id}>
                  <div className="avatar" style={{ background: 'var(--accent)', padding: 5 }}>
                    {/* logo_2.svg's own fill is brand-orange — forced white here
                        via filter (brightness(0) turns any opaque shape solid
                        black, invert(1) flips that to white) instead of a
                        second export, since it now sits on the orange chip. */}
                    <img
                      src="/brand/logo_2.svg"
                      alt="RANGE"
                      style={{ width: '100%', height: 'auto', objectFit: 'contain', filter: 'brightness(0) invert(1)' }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 800 }}>RANGE</div>
                    <div style={{ fontSize: 13.5, color: 'var(--ink)', marginTop: 4, lineHeight: 1.45, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {linkifyBody(a.body ?? '')}
                    </div>
                    {a.buttonLabel && a.buttonUrl && (
                      <a
                        href={a.buttonUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary tap-scale"
                        style={{ width: 'auto', display: 'inline-flex', padding: '9px 18px', fontSize: 13, marginTop: 10 }}
                      >
                        {a.buttonLabel}
                      </a>
                    )}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'moderation') {
              return (
                <div className="activity-item" key={a.id}>
                  <FeedIcon tone="red" icon={FEED_ICONS.shield} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>
                      {tn('activity.modCatchPre', { species: a.moderationSpecies ? ` (${a.moderationSpecies})` : '' })}
                      <button className="activity-who-btn" onClick={() => onOpenTerritory(a.territoryId!)}>
                        {a.territoryId}
                      </button>{' '}
                      {tn('activity.modCatchPost')}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>
                      {tn('activity.modRules')}
                    </div>
                    {a.moderationCoinsRemoved != null && a.moderationCoinsRemoved > 0 && (
                      <div style={{ fontSize: 12.5, color: '#D33', marginTop: 4, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                        {tn('activity.coinsRemoved', { count: a.moderationCoinsRemoved })} <CoinIcon size={16} />
                      </div>
                    )}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'game_event' && a.gameEvent) {
              const ev = a.gameEvent
              const p = ev.payload
              const n = (k: string) => Number(p[k] ?? 0)
              let tone: 'accent' | 'gold' | 'blue' | 'green' | 'red' = 'accent'
              let icon = FEED_ICONS.flame
              let title = ''
              let sub: string | null = null
              let action: (() => void) | undefined
              let cta: string | null = null
              if (ev.kind === 'hot_sector_week') {
                const sectors = (p.sectors as string[] | undefined) ?? []
                title = tr('activity.hotWeek', { sectors: sectors.join(', ') })
                sub = tr('activity.hotWeekSub')
                if (sectors[0]) action = () => onOpenTerritory(sectors[0])
              } else if (ev.kind === 'hot_sector_won') {
                title = tr('activity.hotWon', { id: a.territoryId ?? '' })
                sub = tr('activity.hotWonSub', { coins: n('coins') || 100 })
                action = onOpenOwnAwards
              } else if (ev.kind === 'legend_gained' || ev.kind === 'legend_lost') {
                tone = 'gold'
                icon = FEED_ICONS.laurel
                title =
                  ev.kind === 'legend_gained'
                    ? tr('activity.legendGained', { id: a.territoryId ?? '' })
                    : tr('activity.legendLost', { name: a.who || tr('activity.someone'), id: a.territoryId ?? '' })
                sub = ev.kind === 'legend_gained' ? tr('legend.catchesPeriod', { count: n('catches') }) : tr('activity.legendLostSub')
                if (a.territoryId) action = () => onOpenTerritory(a.territoryId!)
              } else if (ev.kind === 'bite_forecast') {
                tone = 'blue'
                icon = FEED_ICONS.bars
                title = n('score') >= 5 ? tr('activity.forecastGreat', { score: n('score') }) : tr('activity.forecastGood', { score: n('score') })
                sub = p.from && p.to ? tr('activity.forecastSub', { from: String(p.from), to: String(p.to) }) : null
                action = onOpenMap
              } else if (ev.kind === 'sector_forecast') {
                tone = 'blue'
                icon = FEED_ICONS.bars
                title = tr('activity.sectorForecast', { id: a.territoryId ?? '', score: n('score') })
                sub = p.from && p.to ? tr('activity.forecastSub', { from: String(p.from), to: String(p.to) }) : null
                if (a.territoryId) action = () => onOpenTerritory(a.territoryId!)
              } else if (ev.kind === 'sector_attacked') {
                tone = 'red'
                icon = FEED_ICONS.shield
                title = tr('activity.sectorAttacked', { name: a.who || tr('activity.someone'), id: a.territoryId ?? '' })
                sub = tr('activity.sectorAttackedSub', { value: n('defense') })
                if (a.territoryId) action = () => onOpenTerritory(a.territoryId!)
              } else if (ev.kind === 'support_reply') {
                // A nudge into the support chat, not the answer itself (decided 06.10).
                tone = 'blue'
                icon = FEED_ICONS.chat
                title = tr('activity.supportReply')
                cta = tr('activity.supportOpen')
                const ticketId = typeof p.ticket_id === 'number' ? p.ticket_id : null
                if (onOpenFaq) action = () => onOpenFaq(ticketId)
              } else if (ev.kind === 'admin_gift') {
                // A super admin's gift (admin_gift): their own words if they
                // wrote any, the amounts under them.
                tone = 'gold'
                icon = FEED_ICONS.gift
                title = typeof p.note === 'string' && p.note ? p.note : tr('activity.giftTitle')
                sub = [
                  n('coins') > 0 ? tr('activity.giftCoins', { count: n('coins') }) : null,
                  n('spins') > 0 ? tr('activity.giftSpins', { count: n('spins') }) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
                if (typeof p.note === 'string' && p.note) sub = `${tr('activity.giftTitle')}: ${sub}`
                action = onOpenShop
              } else if (ev.kind === 'geo_bonus') {
                // «Где это?»'s quest: a catch in the day's panorama sector.
                tone = 'gold'
                icon = FEED_ICONS.gift
                title = tn('activity.geoDone')
                sub = tn('activity.geoDoneSub', { id: a.territoryId ?? '', coins: n('coins') || 50 })
                if (a.territoryId) action = () => onOpenTerritory(a.territoryId!)
              } else if (ev.kind === 'ny_greeting') {
                // Новый год: поздравление 31 декабря с итогами года, ведёт на «Мой год в RANGE».
                tone = 'red'
                icon = FEED_ICONS.gift
                title = tn('ny.feedGreeting')
                sub = n('catches') > 0 ? tn('ny.feedGreetingSub', { catches: n('catches'), sectors: n('sectors') }) : tn('ny.feedGreetingSubNew')
                action = onOpenNewYear
              } else if (ev.kind === 'ny_advent_reminder') {
                // Новый год: «дверца ждёт» вместо напоминания о ежедневной награде (по 31 декабря).
                tone = 'red'
                icon = FEED_ICONS.gift
                title = tn('ny.feedDoor', { n: n('day') > 0 ? 4 + n('day') : '' })
                sub = tn('ny.feedDoorSub')
                action = onOpenNewYear
              } else if (ev.kind === 'catch_species_changed') {
                // An admin corrected the species of this player's catch
                // (admin_edit_catch): what it was, what it is, the coin change.
                tone = 'blue'
                icon = FEED_ICONS.pencil
                title = tn('activity.speciesChanged')
                const coinsDelta = n('coins')
                sub = [
                  tn('activity.speciesChangedSub', { from: localSpeciesNameLoose(String(p.from ?? '')), to: localSpeciesNameLoose(String(p.to ?? '')) }),
                  coinsDelta ? tn('activity.speciesChangedCoins', { delta: `${coinsDelta > 0 ? '+' : '−'}${Math.abs(coinsDelta)}` }) : null,
                  a.territoryId ? tn('activity.speciesChangedSector', { id: a.territoryId }) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
                if (a.catchId) action = () => onOpenPhoto(a.catchId!)
              } else if (ev.kind === 'catch_edited') {
                // Super admins: a player changed the numbers of their catch
                // (edit_my_catch) — what changed, one tap to the catch.
                tone = 'blue'
                icon = FEED_ICONS.pencil
                title = `${a.who || tr('activity.someone')} изменил улов`
                const changes = Array.isArray(p.changes) ? (p.changes as string[]).join('; ') : ''
                sub = [typeof p.species === 'string' ? p.species : null, a.territoryId ? `сектор ${a.territoryId}` : null].filter(Boolean).join(' · ') + (changes ? `: ${changes}` : '')
                if (a.catchId) action = () => onOpenPhoto(a.catchId!)
              } else if (isVoyageKind(ev.kind)) {
                // Кругосветка: всё открывает «Битву кланов» сразу на глобусе.
                tone = ev.kind === 'clan_voyage_overtaken' ? 'red' : ev.kind === 'clan_voyage_lap' || ev.kind === 'clan_voyage_month' ? 'gold' : 'blue'
                icon = ev.kind === 'clan_voyage_lap' || ev.kind === 'clan_voyage_month' ? FEED_ICONS.medal : FEED_ICONS.target
                title = voyageNoticeText(ev.kind, p) ?? ''
                action = () => {
                  try {
                    sessionStorage.setItem(VOYAGE_OPEN_FLAG, '1')
                  } catch {}
                  onOpenRace()
                }
              } else if (ev.kind === 'rating_overtaken') {
                // Went down from the top 10 of the city's weekly rating (rating_tick).
                icon = FEED_ICONS.podium
                title = tr('activity.ratingOvertaken', { rank: n('rank') })
                sub = [tr('activity.ratingOvertakenSub', { prev: n('prev_rank') }), a.who ? tr('activity.ratingAhead', { name: a.who }) : null].filter(Boolean).join(' · ')
                action = onOpenRating
              } else if (ev.kind.startsWith('clan_') && (ev.kind.startsWith('clan_hq_') || ['clan_buff_planned', 'clan_quest_done', 'clan_quest_ready', 'clan_project_done', 'clan_item_bought', 'clan_recruit_joined', 'clan_recruit_paid', 'clan_week_digest', 'clan_nudge'].includes(ev.kind))) {
                // The clan update: its alarms and news (04_clan_notifications.sql). Every one opens the clan.
                const clan = String(p.clan_name ?? '')
                const id = String(p.territory_id ?? a.territoryId ?? '')
                const clanId = n('clan_id')
                if (clanId) action = () => onOpenClan(clanId)
                if (ev.kind === 'clan_hq_attacked') {
                  tone = 'red'
                  icon = FEED_ICONS.shield
                  title = tr('activity.clanHqAttacked', { clan })
                  sub = tr('activity.clanHqAttackedSub', { id, n: n('defense') })
                } else if (ev.kind === 'clan_hq_siege') {
                  tone = 'red'
                  icon = FEED_ICONS.alert
                  title = tr('activity.clanHqSiege', { clan })
                  sub = tr('activity.clanHqSiegeSub', { id, m: n('minutes') || 90 })
                  if (id) action = () => onOpenTerritory(id)
                } else if (ev.kind === 'clan_hq_saved') {
                  tone = 'green'
                  icon = FEED_ICONS.shield
                  title = tr('activity.clanHqSaved', { name: a.who || tr('activity.someone'), clan })
                } else if (ev.kind === 'clan_hq_fell') {
                  tone = 'red'
                  icon = FEED_ICONS.alert
                  title = tr('activity.clanHqFell', { clan })
                  sub = tr('activity.clanHqFellSub', { n: n('loot') })
                } else if (ev.kind === 'clan_hq_siege_ours') {
                  // 20.11: our clanmate put an enemy HQ under siege (hq-attackers-20-11); opens the sector.
                  tone = 'gold'
                  icon = FEED_ICONS.flame
                  title = tr('activity.clanHqSiegeOurs', { name: a.who || tr('activity.someone'), enemy: String(p.enemy ?? '') })
                  sub = tr('activity.clanHqSiegeOursSub', { id, m: n('minutes') || 90, enemy: String(p.enemy ?? '') })
                  if (id) action = () => onOpenTerritory(id)
                } else if (ev.kind === 'clan_hq_siege_broken') {
                  tone = 'red'
                  icon = FEED_ICONS.shield
                  title = tr('activity.clanHqSiegeBroken', { enemy: String(p.enemy ?? '') })
                  sub = tr('activity.clanHqSiegeBrokenSub', { id, name: a.who || tr('activity.someone') })
                } else if (ev.kind === 'clan_hq_taken') {
                  tone = 'green'
                  icon = FEED_ICONS.medal
                  title = tr('activity.clanHqTaken', { clan, enemy: String(p.enemy ?? '') })
                  sub = n('loot') > 0 ? tr('activity.clanHqTakenSub', { name: a.who || tr('activity.someone'), id, n: n('loot'), total: n('loot_total') || n('loot'), enemy: String(p.enemy ?? '') }) : tr('activity.clanHqTakenSubNoLoot', { name: a.who || tr('activity.someone'), id })
                } else if (ev.kind === 'clan_buff_planned') {
                  icon = FEED_ICONS.flame
                  title = tr('activity.clanBuff', { clan })
                  sub = tr('activity.clanBuffSub')
                } else if (ev.kind === 'clan_quest_done') {
                  tone = 'green'
                  icon = FEED_ICONS.medal
                  title = tr('activity.clanQuestDone', { clan })
                  sub = tr('activity.clanQuestDoneSub', { n: n('reward') })
                } else if (ev.kind === 'clan_quest_ready') {
                  // Sunday evening, to the leader and deputies: the task is done but nobody collected it (clan-quest-remind-15-11).
                  tone = 'gold'
                  icon = FEED_ICONS.gift
                  title = tr('activity.clanQuestReady', { clan })
                  sub = tr('activity.clanQuestReadySub', { n: n('reward') })
                } else if (ev.kind === 'clan_project_done') {
                  tone = 'gold'
                  icon = FEED_ICONS.gift
                  title = tr('activity.clanProjectDone', { name: String(p.name ?? ''), n: n('level') })
                } else if (ev.kind === 'clan_item_bought') {
                  tone = 'gold'
                  icon = FEED_ICONS.gift
                  const kind = typeof p.item === 'string' ? itemKindWord(p.item) : null
                  title = kind && typeof p.item === 'string' ? tr('activity.clanItemBoughtKind', { clan, what: kind, name: itemName(p.item) }) : tr('activity.clanItemBought', { clan, name: typeof p.item === 'string' ? itemName(p.item) : String(p.name ?? '') })
                } else if (ev.kind === 'clan_nudge') {
                  icon = FEED_ICONS.flame
                  title = tr('clan2.activity.nudge', { name: a.who || tr('activity.someone') })
                  sub = tr('clan2.activity.nudgeSub', { clan })
                } else if (ev.kind === 'clan_week_digest') {
                  icon = FEED_ICONS.medal
                  title = tr('clan2.tg.weekTitle', { clan })
                  sub = tr('clan2.activity.weekSub', { income: n('income'), catches: n('catches'), fishers: n('fishers') })
                } else if (ev.kind === 'clan_recruit_joined') {
                  icon = FEED_ICONS.medal
                  title = tr('activity.clanRecruitJoined', { name: a.who || tr('activity.someone'), clan })
                } else {
                  tone = 'green'
                  icon = FEED_ICONS.medal
                  title = tr('activity.clanRecruitPaid', { name: a.who || tr('activity.someone'), n: n('amount') || 100 })
                }
              } else if (ev.kind === 'daily_reward_reminder') {
                tone = 'green'
                icon = FEED_ICONS.gift
                title = tr('activity.reward', { day: n('day') })
                sub = tr('activity.rewardSub', { coins: n('coins') })
                action = onOpenShop
              }
              return (
                <div className={`activity-item${action ? ' tap-scale' : ''}`} key={a.id} style={{ cursor: action ? 'pointer' : undefined }} onClick={action}>
                  <FeedIcon tone={tone} icon={icon} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 800, lineHeight: 1.35 }}>{title}</div>
                    {sub && <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', fontWeight: 600, marginTop: 3 }}>{sub}</div>}
                    {cta && <span className="activity-cta">{cta}</span>}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'system_alert' && a.alertVariant === 'city_request') {
              // A player asked for a city that is not in the game (request_city). For the super admins: Russian only.
              return (
                <div className="activity-item" key={a.id}>
                  <FeedIcon tone="accent" icon={FEED_ICONS.pinPlus} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 800, lineHeight: 1.35 }}>Просят добавить город</div>
                    <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 4, lineHeight: 1.45, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{a.alertText}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'system_alert' && a.alertVariant === 'rare_win') {
              // A rare win (slots jackpot, 3 keys, a legendary box prize — _rare_win_alert). For the super admins: Russian only.
              return (
                <div className="activity-item" key={a.id}>
                  <FeedIcon tone="accent" icon={FEED_ICONS.gift} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 800, lineHeight: 1.35 }}>Крупный выигрыш</div>
                    <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 4, lineHeight: 1.45, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{a.alertText}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'system_alert') {
              return (
                <div className="activity-item" key={a.id}>
                  <FeedIcon tone="red" icon={FEED_ICONS.alert} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 800, lineHeight: 1.35, color: '#B42318' }}>Тревога: что-то сломалось</div>
                    <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 4, lineHeight: 1.45, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{a.alertText}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'clan_chest_reward' || a.kind.startsWith('clan_race_') || a.kind.startsWith('clan_war_')) {
              const clanName = `${tn('sector.qOpen')}${a.clanName ?? tn('activity.clanLower')}${tn('sector.qClose')}`
              const w = a.clanWeek
              const isRace = a.kind !== 'clan_chest_reward'
              const title =
                a.kind === 'clan_war_started'
                  ? tn('activity.warStarted', { clan: clanName })
                  : a.kind === 'clan_war_reminder'
                    ? tn('activity.warReminder', { clan: clanName })
                    : a.kind === 'clan_chest_reward'
                  ? tn('activity.chestOpened', { tier: ['I', 'II', 'III', 'IV', 'V'][(w?.tier ?? 1) - 1] ?? '', clan: clanName })
                  : a.kind === 'clan_race_result' && w?.meters != null
                    ? tn('activity.raceEndedFar', { clan: clanName, place: w?.place ?? '—', m: w.meters })
                  : a.kind === 'clan_race_finished' && w?.buoy
                    ? tn('activity.buoyPassed', { clan: clanName, m: w.buoy })
                  : a.kind === 'clan_race_result'
                    ? w?.finished
                      ? tn('activity.raceFinishedPlace', { clan: clanName, place: w?.place ?? '—' })
                      : tn('activity.raceEnded', { clan: clanName, place: w?.place ?? '—' })
                    : a.kind === 'clan_race_overtaken'
                      ? tn('activity.overtaken', { clan: clanName, place: w?.place ?? '—' })
                      : tn('activity.boatFinished', { clan: clanName })
              const sub =
                a.kind === 'clan_war_started'
                  ? tn('activity.warStartedSub')
                  : a.kind === 'clan_war_reminder'
                    ? tn('activity.warReminderSub')
                    : a.kind === 'clan_race_overtaken'
                  ? w?.ahead
                    ? tn('activity.ahead', { name: w.ahead })
                    : tn('activity.pull')
                  : a.kind === 'clan_race_finished' && w?.buoy
                    ? tn('activity.buoySub', { coins: w?.coins ?? 0 })
                  : a.kind === 'clan_race_finished'
                    ? tn('activity.resultsNight')
                    : a.kind === 'clan_race_result' && w?.trophies
                      ? w.xp
                        ? tn('activity.clanTrophiesXp', { count: w.trophies, xp: w.xp })
                        : tn('activity.clanTrophies', { count: w.trophies })
                      : (a.kind === 'clan_race_result' || a.kind === 'clan_chest_reward') && w?.xp
                        ? tn('activity.clanXp', { xp: w.xp })
                        : null
              return (
                <div className="activity-item tap-scale" key={a.id} style={{ cursor: 'pointer' }} onClick={() => (isRace ? onOpenRace() : a.clanId && onOpenClan(a.clanId))}>
                  <div style={{ flex: '0 0 auto' }}>
                    <ClanCrest crest={a.clanCrest} size={44} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>{title}</div>
                    {sub && <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>{sub}</div>}
                    {/* A buoy's coins come only at the results: no «+N» on the buoy note itself. */}
                    {!!w?.coins && !(a.kind === 'clan_race_finished' && w.buoy) && (
                      <div style={{ fontSize: 12.5, color: 'var(--ink)', marginTop: 4, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 4 }}>
                        +{w.coins} <CoinIcon size={16} />
                      </div>
                    )}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'referral_joined' || a.kind === 'referral_reward') {
              return (
                <div
                  className={`activity-item${a.kind === 'referral_reward' && a.catchId ? ' tap-scale' : ''}`}
                  key={a.id}
                  style={{ cursor: a.kind === 'referral_reward' && a.catchId ? 'pointer' : undefined }}
                  onClick={() => a.kind === 'referral_reward' && a.catchId && onOpenPhoto(a.catchId)}
                >
                  <FeedIcon tone="accent" icon={FEED_ICONS.medal} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>
                      <button
                        className="activity-who-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenUser(a.userId)
                        }}
                      >
                        {a.who}
                      </button>{' '}
                      {a.kind === 'referral_joined' ? tn('activity.refJoined') : tn('activity.refFirstCatch')}
                    </div>
                    <div style={{ fontSize: 12.5, color: a.kind === 'referral_reward' ? 'var(--accent)' : 'var(--ink-soft)', fontWeight: 700, marginTop: 3, display: 'flex', alignItems: 'center', gap: 4 }}>
                      {a.kind === 'referral_reward' ? (
                        <>
                          +100 <CoinIcon size={16} /> {tn('activity.refPlus')}
                        </>
                      ) : (
                        tn('activity.refWaiting')
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'clan_chat_mention') {
              return (
                <div className="activity-item tap-scale" key={a.id} style={{ cursor: 'pointer' }} onClick={() => a.clanId && onOpenClanChat(a.clanId)}>
                  <div style={{ flex: '0 0 auto' }}>
                    <ClanCrest crest={a.clanCrest} size={44} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>
                      <button
                        className="activity-who-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenUser(a.userId)
                        }}
                      >
                        {a.who}
                      </button>{' '}
                      {tn('activity.mentioned', { clan: a.clanName ?? tn('activity.clanLower') })}
                    </div>
                    {a.commentText && <div className="activity-comment-quote">«{a.commentText}»</div>}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind.startsWith('clan_')) {
              const clanName = `${tn('sector.qOpen')}${a.clanName ?? tn('activity.clanLower')}${tn('sector.qClose')}`
              const text =
                a.kind === 'clan_invite'
                  ? <><button className="activity-who-btn" onClick={() => onOpenUser(a.userId)}>{a.who}</button> {tn('activity.clanInvite', { clan: clanName })}</>
                  : a.kind === 'clan_join_request'
                    ? <><button className="activity-who-btn" onClick={() => onOpenUser(a.userId)}>{a.who}</button> {tn('activity.clanRequest', { clan: clanName })}</>
                    : a.kind === 'clan_join_accepted'
                      ? <>{tn('activity.clanAccepted', { clan: clanName })}</>
                      : a.kind === 'clan_role_changed'
                        ? <>{tn('activity.clanRoleChanged', { clan: clanName, role: CLAN_ROLE_LABEL[(a.clanRole as ClanRole) ?? 'member']?.toLowerCase() ?? '' })}</>
                        : a.kind === 'clan_disbanded'
                          ? <>{tn('activity.clanDisbanded', { clan: clanName })}</>
                          : <>{tn('activity.clanKicked', { clan: clanName })}</>
              return (
                <div
                  className="activity-item tap-scale"
                  key={a.id}
                  style={{ cursor: a.clanId && a.kind !== 'clan_kicked' && a.kind !== 'clan_disbanded' ? 'pointer' : undefined }}
                  onClick={() => a.clanId && a.kind !== 'clan_kicked' && a.kind !== 'clan_disbanded' && onOpenClan(a.clanId)}
                >
                  <div style={{ flex: '0 0 auto' }}>
                    <ClanCrest crest={a.clanCrest} size={44} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>{text}</div>
                    {a.kind === 'clan_invite' && <div style={{ fontSize: 12.5, color: 'var(--accent)', fontWeight: 700, marginTop: 3 }}>{tn('activity.openAccept')}</div>}
                    {a.kind === 'clan_join_request' && <div style={{ fontSize: 12.5, color: 'var(--accent)', fontWeight: 700, marginTop: 3 }}>{tn('activity.reviewRequest')}</div>}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'comment_removed') {
              return (
                <div className="activity-item" key={a.id}>
                  <FeedIcon tone="red" icon={FEED_ICONS.shield} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>{tn('activity.commentRemoved')}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>
                      {tn('activity.commentRules')}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'award') {
              return (
                <div className="activity-item tap-scale" key={a.id} style={{ cursor: 'pointer' }} onClick={onOpenOwnAwards}>
                  <AwardFeedIcon title={a.awardTitle} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>{tn('activity.newAward', { title: localAwardTitle(a.awardTitle ?? '') })}</div>
                    {a.awardSubtitle && <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>{localAwardSubtitle(a.awardTitle ?? '', a.awardSubtitle)}</div>}
                    {!!a.awardCoins && <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>{tn(a.awardKey ? 'activity.coinsPlusKey' : 'activity.coinsPlus', { count: a.awardCoins })}</div>}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'challenge') {
              return (
                <div className="activity-item tap-scale" key={a.id} style={{ cursor: 'pointer' }} onClick={onOpenChallenges}>
                  <FeedIcon tone="accent" icon={FEED_ICONS.target} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>{tn('activity.challengeDone', { title: localChallengeName(a.challengeTitle ?? '') })}</div>
                    {!!a.challengeCoins && <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>{tn('activity.coinsPlus', { count: a.challengeCoins })}</div>}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'challenges_week_done') {
              return (
                <div className="activity-item tap-scale" key={a.id} style={{ cursor: 'pointer' }} onClick={onOpenChallenges}>
                  <FeedIcon tone="accent" icon={FEED_ICONS.targetDone} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>{tn('activity.allChallenges')}</div>
                    {!!a.challengeCoins && <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>{tn('activity.coinsWeek', { count: a.challengeCoins })}</div>}
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'challenge_deadline') {
              return (
                <div className="activity-item tap-scale" key={a.id} style={{ cursor: 'pointer' }} onClick={onOpenChallenges}>
                  <FeedIcon tone="accent" icon={FEED_ICONS.clock} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>{tn('activity.challengesEnding', { hours: a.challengeHours ?? 48 })}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>{tn('activity.challengesEndingSub')}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            if (a.kind === 'weekly_result') {
              return (
                <div className="activity-item tap-scale" key={a.id} style={{ cursor: 'pointer' }} onClick={onOpenLastWeek}>
                  <FeedIcon tone="blue" icon={FEED_ICONS.podium} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>
                      {tn('activity.weeklyResult', { rank: a.weeklyRank ?? '' })}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>
                      {a.weeklySectors} {pluralSectors(a.weeklySectors ?? 0)} · {a.weeklyCatches} {pluralCatches(a.weeklyCatches ?? 0)}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {unreadIds.has(a.id) && <span className="unread-dot" />}
                      {formatWhen(a.createdAt)}
                    </div>
                  </div>
                </div>
              )
            }
            const meta = formatCatchMeta(a.lengthCm, a.weightKg)
            const text =
              a.kind === 'sector_lost'
                ? tn('activity.sectorLost', { id: a.territoryId ?? '' })
                : a.kind === 'follow'
                  ? tn('activity.followed')
                  : a.kind === 'like'
                    ? tn('activity.liked')
                    : a.kind === 'comment'
                      ? tn('activity.commented')
                      : a.kind === 'comment_reply'
                        ? tn('activity.replied')
                        : tn(a.claimed ? 'activity.caughtClaimed' : 'activity.caught', { fish: a.speciesName?.toLowerCase() ?? tn('activity.fishDefault') })
            const isComment = a.kind === 'comment' || a.kind === 'comment_reply'
            return (
              <div className="activity-item" key={a.id}>
                {/* Every entry is somebody else's doing now, so the name is
                    always a way through to their profile. */}
                <div className="avatar" style={{ background: a.kind === 'sector_lost' ? 'var(--accent)' : 'var(--blue)' }}>
                  {a.avatarUrl ? <img src={thumbUrl(a.avatarUrl, 96)} alt="" loading="lazy" decoding="async" /> : a.who.slice(0, 1)}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>
                    <button className="activity-who-btn" onClick={() => onOpenUser(a.userId)}>
                      {a.who}
                    </button>{' '}
                    {text}
                  </div>
                  {a.territoryId && a.territoryKind && (
                    <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 2 }}>
                      <button className="activity-who-btn" onClick={() => onOpenTerritory(a.territoryId!)}>
                        {tn('activity.territoryN', { id: a.territoryId })}
                      </button>{' '}
                      · {KIND_LABEL[a.territoryKind]}
                    </div>
                  )}
                  {isComment && a.commentText && (
                    <button className="activity-comment-quote tap-scale" onClick={() => a.catchId && onOpenPhoto(a.catchId, a.commentId)}>
                      «{a.commentText}»
                    </button>
                  )}
                  {meta && !isComment && (
                    <div style={{ fontSize: 12.5, color: 'var(--ink-faint)', marginTop: 2, fontWeight: 600 }}>{meta}</div>
                  )}
                  <div style={{ fontSize: 11.5, color: 'var(--ink-faint)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {unreadIds.has(a.id) && <span className="unread-dot" />}
                    {formatWhen(a.createdAt)}
                  </div>
                </div>
                {a.speciesName && (
                  <div
                    className="fish-thumb"
                    style={{ width: 44, height: 44, cursor: a.catchId ? 'pointer' : undefined, background: a.photoUrl ? undefined : CATEGORY_GRADIENT[a.speciesCategory ?? 'marine'] }}
                    onClick={() => a.catchId && onOpenPhoto(a.catchId, isComment ? a.commentId : null)}
                  >
                    {a.photoUrl ? <img src={thumbUrl(a.photoUrl, 160)} alt={a.speciesName} loading="lazy" decoding="async" /> : <FishIcon size={18} />}
                  </div>
                )}
              </div>
            )
          })
        ) : (
          <div style={{ padding: '26px 22px', textAlign: 'center', color: 'var(--ink-soft)', fontSize: 13.5, lineHeight: 1.5 }}>
            {filter === 'mine' ? (
              tn('activity.mineEmpty')
            ) : filter === 'friends' ? (
              <>
                {tn('activity.friendsEmpty')}
                <br />
                <button
                  className="btn-secondary tap-scale"
                  style={{ width: 'auto', display: 'inline-flex', padding: '10px 20px', fontSize: 13.5, marginTop: 14 }}
                  onClick={onOpenRating}
                >
                  {tn('activity.findAnglers')}
                </button>
              </>
            ) : (
              tn('activity.none')
            )}
          </div>
        )}
      </div>
    </div>
  )
}

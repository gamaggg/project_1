'use client'

import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { PanoramaViewer } from '@/components/app-shell/PanoramaViewer'
import { CoinIcon } from '@/components/app-shell/CoinIcon'
import { useGeoBoard, useGeoSector, useGeoToday, useProfile, useSectorInsights } from '@/lib/supabase/queries'
import { useAuth } from '@/components/providers/AuthProvider'
import type { Territory } from '@/lib/data/types'
import { CITIES, type CityId } from '@/lib/data/city'
import { GEO_BONUS, GEO_COINS, GEO_NEIGHBOUR_M, GEO_RECORD_MIN_CM, GEO_RECORD_MIN_KG, formatGeoDistance, geoImageUrl, type GeoResult, type GeoToday } from '@/lib/geo'
import { thumbUrl } from '@/lib/supabase/imageUrl'
import { LegendWreath } from '@/components/app-shell/SectorInsights'
import { useNow } from '@/lib/useNow'
import { currentLocale, tn } from '@/lib/i18n/runtime'
import { KIND_LABEL } from '@/lib/data/species'
import { FishDrawing } from '@/components/app-shell/FishDrawing'
import { nameInitials } from '@/lib/initials'
import { W4_GEO_IN } from '@/lib/data/citiesW4'

const IN_CITY: Record<CityId, string> = {
  get batumi() {
    return tn('geoGame.inBatumi')
  },
  get moscow() {
    return tn('geoGame.inMoscow')
  },
  get spb() {
    return tn('geoGame.inSpb')
  },
  get sochi() {
    return tn('geoGame.inSochi')
  },
  get tbilisi() {
    return tn('geoGame.inTbilisi')
  },
  get kazan() {
    return tn('geoGame.inKazan')
  },
  get nnov() {
    return tn('geoGame.inNnov')
  },
  get varna() {
    return tn('geoGame.inVarna')
  },
  get anapa() {
    return tn('geoGame.inAnapa')
  },
  get kyiv() {
    return tn('geoGame.inKyiv')
  },
  get odesa() {
    return tn('geoGame.inOdesa')
  },
  get yerevan() {
    return tn('geoGame.inYerevan')
  },
  get krasnodar() {
    return tn('geoGame.inKrasnodar')
  },
  get baku() {
    return tn('geoGame.inBaku')
  },
  get ganja() {
    return tn('geoGame.inGanja')
  },
  get qusar() {
    return tn('geoGame.inQusar')
  },
  ...W4_GEO_IN,
}
const KIND: Record<string, string> = KIND_LABEL

type Pano = { image: string; heading: number }

function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)))
}

function leftLabel(ms: number) {
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  return h > 0 ? tn('geoGame.hm', { h, m }) : tn('fmt.minShort', { count: m })
}

function whenLabel(iso: string, now: number) {
  const d = new Date(iso)
  const days = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000)
  const time = d.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })
  if (days <= 0) return tn('geoGame.today', { time })
  if (days === 1) return tn('geoGame.yesterday', { time })
  if (days < 7) return tn('geoGame.daysAgo', { count: days })
  return d.toLocaleDateString(currentLocale(), { day: 'numeric', month: 'long' })
}

function dateLabel(iso: string) {
  return new Date(iso).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'long' })
}

// The record's size — what makes it one (GEO_RECORD_MIN_*): «1,2 кг · 45 см».
function recordLabel(weightKg: number | null, lengthCm: number | null) {
  return [
    weightKg != null && weightKg >= GEO_RECORD_MIN_KG && `${Number(weightKg).toLocaleString(currentLocale())} ${tn('fmt.kg')}`,
    lengthCm != null && lengthCm >= GEO_RECORD_MIN_CM && `${lengthCm} ${tn('fmt.cm')}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

function sizeLabel(weightKg: number | null, lengthCm: number | null) {
  if (weightKg != null) return `${Number(weightKg).toLocaleString(currentLocale())} ${tn('fmt.kg')}`
  if (lengthCm != null) return `${lengthCm} ${tn('fmt.cm')}`
  return null
}

// A number that counts up once when it first shows.
function CountUp({ to, ms = 700 }: { to: number; ms?: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = requestAnimationFrame(() => setV(to))
      return () => cancelAnimationFrame(id)
    }
    let raf = 0
    let start: number | null = null
    const tick = (ts: number) => {
      if (start === null) start = ts
      const t = Math.min(1, (ts - start) / ms)
      setV(Math.round(to * (1 - (1 - t) ** 3)))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <>{v}</>
}

// «Где это?»: today's panorama of a shore (the same for everyone in the
// city); «Выбрать сектор на карте» goes to the app's map to pick the sector
// (GeoMapOverlay). After the answer this screen is about the place: the
// verdict, the day's quest (a catch there before midnight, +GEO_BONUS) and
// the sector told as a story — who holds it, what's caught there, the record
// and the last catches.
export function GeoScreen({
  sectors,
  active,
  onStartPick,
  onShowOnMap,
  onOpenTerritory,
  onOpenCatch,
  onOpenUser,
  onShare,
}: {
  // Every sector (the day's game may be in the other city — see below).
  sectors: Territory[]
  // The panorama is WebGL — only while this screen is the one showing, so
  // it never runs next to the map's own.
  active: boolean
  onStartPick: (pano: Pano) => void
  onShowOnMap: (result: GeoResult) => void
  onOpenTerritory: (id: string) => void
  onOpenCatch: (id: number) => void
  onOpenUser: (id: string) => void
  onShare: (text: string) => void
}) {
  const { data: today, isLoading, isError, refetch } = useGeoToday()

  if (isLoading) {
    return (
      <div className="geo">
        <div className="geo-stage geo-skel" aria-hidden />
        <div className="geo-goal geo-skel-line" aria-hidden />
      </div>
    )
  }
  if (isError || !today) {
    return (
      <div className="geo-empty">
        <p>{tn('geoGame.loadFailed')}</p>
        <button className="btn-secondary" onClick={() => void refetch()}>
          {tn('geoGame.retry')}
        </button>
      </div>
    )
  }
  // The day's game is in today.city: the profile's city, or — answered
  // before moving to the other one — where it was played, until midnight.
  const city = today.city
  if (!today.panorama) {
    return (
      <div className="geo-empty">
        <div className="geo-empty-art" aria-hidden />
        <div className="geo-empty-title">{tn('geoGame.soon')}</div>
        <p>{tn('geoGame.soonText', { city: IN_CITY[city] })}</p>
      </div>
    )
  }

  const pano = { image: today.panorama.image, heading: today.panorama.heading }

  if (today.result) {
    return (
      <GeoResultView
        city={city}
        sectors={sectors}
        today={today}
        result={today.result}
        pano={pano}
        onShowOnMap={() => onShowOnMap(today.result!)}
        onOpenTerritory={onOpenTerritory}
        onOpenCatch={onOpenCatch}
        onOpenUser={onOpenUser}
        onShare={onShare}
      />
    )
  }

  return (
    <div className="geo">
      <div className="geo-stage" data-tour="geo-pano">
        {active ? (
          <PanoramaViewer key={today.panorama.id} className="geo-pano" src={geoImageUrl(pano.image)} preview={geoImageUrl(pano.image, 'small')} heading={pano.heading} />
        ) : (
          <div className="geo-pano geo-pano-still" style={{ backgroundImage: `url(${geoImageUrl(pano.image, 'small')})` }} />
        )}
        <span className="geo-stage-chip">{tn('geoGame.dayPano', { city: CITIES[city].name })}</span>
      </div>
      <div className="geo-goal" data-tour="geo-goal">
        <div>
          <b>{tn('geoGame.recognise')}</b>
          <span>{tn('geoGame.recogniseText')}</span>
        </div>
        <span className="geo-prize">
          +{GEO_COINS}
          <CoinIcon size={20} />
        </span>
      </div>
      <button className="btn-primary geo-cta" data-tour="geo-cta" onClick={() => onStartPick(pano)}>
        <HexIcon /> {tn('geoGame.pickSector')}
      </button>
      <p className="geo-foot">{tn('geoGame.oneTry')}</p>
    </div>
  )
}

function GeoResultView({
  city,
  sectors,
  today,
  result,
  pano,
  onShowOnMap,
  onOpenTerritory,
  onOpenCatch,
  onOpenUser,
  onShare,
}: {
  city: CityId
  sectors: Territory[]
  today: GeoToday
  result: GeoResult
  pano: Pano
  onShowOnMap: () => void
  onOpenTerritory: (id: string) => void
  onOpenCatch: (id: number) => void
  onOpenUser: (id: string) => void
  onShare: (text: string) => void
}) {
  const now = useNow(30_000)
  const { data: board } = useGeoBoard(true)
  const { user } = useAuth()
  const { data: me } = useProfile(user?.id ?? null)
  const sector = sectors.find((s) => s.id === result.territoryId) ?? null
  const neighbour = useMemo(() => {
    if (result.correct) return false
    const a = sectors.find((s) => s.id === result.guessTerritoryId)
    return !!a && !!sector && metres(a, sector) <= GEO_NEIGHBOUR_M
  }, [sectors, sector, result])
  const left = Math.max(0, Date.parse(today.nextReset) - now)
  const day = dateLabel(`${today.day}T12:00:00`)

  function share() {
    const line = result.correct ? tn('geoGame.shareHit', { coins: result.coins }) : neighbour ? tn('geoGame.shareNear') : tn('geoGame.shareMiss', { dist: formatGeoDistance(result.distance) })
    onShare(tn('geoGame.shareText', { city: CITIES[city].name, day, line }))
  }

  return (
    <div className="geo">
      {/* The place is the card: the panorama behind everything (~65° of it
          around where its view opens, a 2400px-wide turn, drifting slowly
          round), its lower part blurred and darkened under the verdict. */}
      <section className={`geo-verdict-card${result.correct ? ' win' : ''}`}>
        <div className="geo-verdict-bg" style={{ backgroundImage: `url(${geoImageUrl(pano.image)})`, '--pan': `${Math.round((-2400 * pano.heading) / 360)}px` } as CSSProperties} aria-hidden />
        <div className="geo-verdict-blur" aria-hidden />
        <div className="geo-verdict-tint" aria-hidden />
        <div className="geo-verdict-top">
          <span className="geo-verdict-chip">{tn('geoGame.verdictDay', { day })}</span>
          {result.territoryId && (
            <span className="geo-verdict-chip geo-verdict-place">
              <i aria-hidden />
              {result.territoryId}
              {sector && <small>{KIND[sector.kind]?.toLowerCase()}</small>}
            </span>
          )}
        </div>
        <div className="geo-verdict-body">
          <div className="geo-kicker">{result.correct ? tn('geoGame.youGuessed') : neighbour ? tn('geoGame.veryClose') : tn('geoGame.missed')}</div>
          {result.correct ? (
            <div className="geo-big-coins">
              +<CountUp to={result.coins} />
              <CoinIcon size={28} />
            </div>
          ) : (
            <div className="geo-headline">{neighbour ? tn('geoGame.nextCell') : tn('geoGame.missBy', { dist: formatGeoDistance(result.distance) })}</div>
          )}
          {/* The sector is named up top — this line is about you. */}
          <div className="geo-verdict-sub">
            {result.correct ? tn('geoGame.youKnew') : neighbour ? tn('geoGame.youPickedNear', { id: result.guessTerritoryId }) : tn('geoGame.youPicked', { id: result.guessTerritoryId })}
          </div>
          <div className="geo-verdict-meta">
            {result.players <= 1 ? tn('geoGame.firstToday') : tn('geoGame.guessedOf', { winners: result.winners, players: result.players, rank: result.rank })}
          </div>
          <div className="geo-verdict-actions">
            <button className="btn-secondary" onClick={onShowOnMap}>
              <HexIcon /> {tn('geoGame.onMap')}
            </button>
            <button className="btn-secondary" onClick={share}>
              {tn('geoGame.share')}
            </button>
          </div>
        </div>
      </section>

      {result.territoryId && (
        <section className={`geo-quest${result.bonusCoins > 0 ? ' done' : ''}`} data-tour="geo-quest">
          <span className="geo-quest-icon" aria-hidden>
            <TargetIcon />
          </span>
          <div className="geo-quest-text">
            <small>{tn('geoGame.questTitle')}</small>
            <b>{result.bonusCoins > 0 ? tn('geoGame.questDone', { id: result.territoryId }) : tn('geoGame.questTodo', { id: result.territoryId })}</b>
            <span>{result.bonusCoins > 0 ? tn('geoGame.questCoins') : tn('geoGame.questLeft', { left: leftLabel(left) })}</span>
          </div>
          <span className="geo-prize">
            {result.bonusCoins > 0 ? '✓' : '+'}
            {GEO_BONUS}
            <CoinIcon size={20} />
          </span>
        </section>
      )}

      {result.territoryId && <SectorStory id={result.territoryId} sector={sector} onOpenTerritory={onOpenTerritory} onOpenCatch={onOpenCatch} onOpenUser={onOpenUser} />}

      {board && board.length > 0 && (
        <section className="geo-board">
          <div className="geo-section-title" data-tour="geo-board">
            {tn('geoGame.boardTitle', { city: IN_CITY[city] })}
          </div>
          {board.map((r, i) => {
            // Your own row has your face too, even before the board brings it.
            const avatar = r.avatarUrl ?? (r.isMe ? (me?.avatarUrl ?? null) : null)
            const name = r.isMe ? (me?.displayName ?? r.displayName) : r.displayName
            return (
              <button
                key={r.userId}
                type="button"
                className={`geo-board-row${r.isMe ? ' me' : ''}${r.correct ? ' win' : ''}`}
                style={{ '--i': i } as CSSProperties}
                disabled={r.isMe}
                onClick={() => onOpenUser(r.userId)}
              >
                <span className="geo-board-place">{i + 1}</span>
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element -- small avatar from storage
                  <img className="geo-board-avatar" src={thumbUrl(avatar, 64)} alt="" />
                ) : (
                  <span className="geo-board-avatar initials">{nameInitials(name ?? tn('common.angler'), 1)}</span>
                )}
                <span className="geo-board-name">
                  {name ?? tn('common.angler')}
                  {r.isMe && <small> · {tn('geoGame.you')}</small>}
                </span>
                <span className="geo-board-dist">{r.correct ? tn('geoGame.spotOn') : formatGeoDistance(r.distance)}</span>
              </button>
            )
          })}
        </section>
      )}

      <p className="geo-foot">{tn('geoGame.newIn', { left: leftLabel(left) })}</p>
      {result.source === 'mapillary' && (
        <p className="geo-credit">
          {tn('geoGame.credit', { author: result.author ? `: ${result.author}` : '' })} ·{' '}
          <a href={`https://www.mapillary.com/app/?pKey=${result.sourceId}`} target="_blank" rel="noopener noreferrer">
            Mapillary
          </a>
          , CC BY-SA 4.0
        </p>
      )}
    </div>
  )
}

// The answer's sector, told: who holds it and what that means for you, how
// busy it is, what's caught here, the record, when it bites, the legend and
// the last three catches.
function SectorStory({
  id,
  sector,
  onOpenTerritory,
  onOpenCatch,
  onOpenUser,
}: {
  id: string
  sector: Territory | null
  onOpenTerritory: (id: string) => void
  onOpenCatch: (id: number) => void
  onOpenUser: (id: string) => void
}) {
  const { data: story, isLoading } = useGeoSector(id)
  const { data: insights } = useSectorInsights(id)
  const now = useNow(60_000)

  if (isLoading || !story) {
    return (
      <section className="geo-story" aria-busy="true">
        <div className="geo-story-head">
          <span className="geo-story-hex" aria-hidden />
          <div className="geo-skel-line w40" />
        </div>
        <div className="geo-skel-block" />
        <div className="geo-story-stats">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="geo-stat geo-skel-block small" />
          ))}
        </div>
      </section>
    )
  }

  const shield = sector?.shieldUntil && Date.parse(sector.shieldUntil) > now ? sector.shieldUntil : null
  const hot = sector?.hotUntil && Date.parse(sector.hotUntil) > now ? sector.hotUntil : null
  const status = sector?.status ?? (story.owner ? 'other' : 'free')
  const best = bestWindow(insights?.hours ?? null)
  // The server already leaves small fish out; checked here too.
  const record =
    story.record && ((story.record.weightKg ?? 0) >= GEO_RECORD_MIN_KG || (story.record.lengthCm ?? 0) >= GEO_RECORD_MIN_CM) ? story.record : null
  const firstDay = story.firstAt ? new Date(story.firstAt).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short' }).replace('.', '') : null
  const maxSpecies = Math.max(1, ...story.species.map((s) => s.count))

  return (
    <section className="geo-story">
      {/* The tip points at the head — the whole story is taller than a phone. */}
      <button className="geo-story-head" data-tour="geo-story" onClick={() => onOpenTerritory(id)}>
        <span className={`geo-story-hex ${status}`} aria-hidden />
        <span className="geo-story-title">
          <small>{sector ? KIND[sector.kind] : tn('geoGame.sector')}</small>
          <b>{tn('geoGame.sectorId', { id })}</b>
        </span>
        <span className="geo-story-open">
          {tn('geoGame.open')}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </button>

      {/* Who holds it — and what you can do about that. Under a shield there's
          no «отбей»: it can't be taken now (the catch still counts). */}
      <div className={`geo-owner ${status}`}>
        {status === 'free' ? (
          <>
            <span className="geo-owner-badge free" aria-hidden>
              <StarIcon />
            </span>
            <div>
              <b>{story.catches === 0 ? tn('geoGame.nobody') : tn('geoGame.free')}</b>
              <span>{story.catches === 0 ? tn('geoGame.catchFirst') : tn('geoGame.noOwner')}</span>
            </div>
          </>
        ) : (
          <>
            <button className="geo-owner-avatar" onClick={() => story.owner && onOpenUser(story.owner.id)} aria-label={story.owner?.name ?? tn('geoGame.owner')}>
              {story.owner?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- small avatar from storage
                <img src={thumbUrl(story.owner.avatarUrl, 96)} alt="" />
              ) : (
                <span>{nameInitials(story.owner?.name ?? tn('common.angler'), 1)}</span>
              )}
            </button>
            <div>
              <b>{status === 'mine' ? tn('geoGame.yourSector') : tn('geoGame.heldBy', { name: story.owner?.name ?? tn('geoGame.anglerLower') })}</b>
              <span>
                {shield
                  ? status === 'mine'
                    ? tn('geoGame.shieldMine', { date: dateLabel(shield) })
                    : tn('geoGame.shieldOther', { date: dateLabel(shield) })
                  : status === 'mine'
                    ? story.owner?.since
                      ? tn('geoGame.mineSince', { date: dateLabel(story.owner.since) })
                      : tn('geoGame.mineKeep')
                    : (sector?.defense ?? 0) > 0
                      ? tn('geoGame.defense', { n: sector!.defense })
                      : tn('geoGame.defenseDown')}
              </span>
            </div>
          </>
        )}
      </div>
      {hot && (
        <div className="geo-hot">
          <span aria-hidden>
            <FlameIcon />
          </span>
          {tn('geoGame.hot', { date: dateLabel(hot) })}
        </div>
      )}

      {story.catches > 0 ? (
        <>
          <div className="geo-story-stats">
            <div className="geo-stat" style={{ '--i': 0 } as CSSProperties}>
              <b>
                <CountUp to={story.catches} />
              </b>
              <span>{tn('plural.catch', { count: story.catches })}</span>
            </div>
            <div className="geo-stat" style={{ '--i': 1 } as CSSProperties}>
              <b>
                <CountUp to={story.anglers} />
              </b>
              <span>{tn('plural.angler', { count: story.anglers })}</span>
            </div>
            <div className="geo-stat" style={{ '--i': 2 } as CSSProperties}>
              <b>
                <CountUp to={story.species.length} />
              </b>
              <span>{tn('plural.species', { count: story.species.length })}</span>
            </div>
            <div className="geo-stat" style={{ '--i': 3 } as CSSProperties}>
              <b className="small">{firstDay ?? '—'}</b>
              <span>{tn('geoGame.firstCatch')}</span>
            </div>
          </div>

          <div className="geo-story-block">
            <div className="geo-section-title">{tn('geoGame.whatCaught')}</div>
            <div className="geo-species">
              {story.species.map((s, i) => (
                <div key={s.key} className="geo-species-row" style={{ '--i': i, '--w': `${(s.count / maxSpecies) * 100}%` } as CSSProperties}>
                  <FishDrawing speciesKey={s.key} className="geo-species-art" />
                  <span className="geo-species-name">{s.name ?? s.key}</span>
                  <span className="geo-species-bar" aria-hidden>
                    <i />
                  </span>
                  <span className="geo-species-count">{s.count}</span>
                </div>
              ))}
            </div>
          </div>

          {(record || best || insights?.legend) && (
            <div className="geo-facts">
              {record && (
                <button className="geo-fact" onClick={() => onOpenCatch(record.catchId)}>
                  <span className="geo-fact-icon gold" aria-hidden>
                    <TrophyIcon />
                  </span>
                  <span>
                    <small>{tn('geoGame.record')}</small>
                    <b>
                      {record.speciesName} · {recordLabel(record.weightKg, record.lengthCm)}
                    </b>
                    {record.userName && <em>{record.userName}</em>}
                  </span>
                </button>
              )}
              {best && (
                <div className="geo-fact">
                  <span className="geo-fact-icon blue" aria-hidden>
                    <ClockIcon />
                  </span>
                  <span>
                    <small>{tn('geoGame.bestBite')}</small>
                    <b>{best}</b>
                  </span>
                </div>
              )}
              {insights?.legend && (
                <button className="geo-fact" onClick={() => onOpenUser(insights.legend!.id)}>
                  {/* The legend as on the sector's own screen: their face in the laurel wreath. */}
                  <LegendWreath size={40}>
                    <span className="standing-avatar geo-legend-avatar">
                      {insights.legend.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- small avatar thumbnail, as on the sector screen
                        <img src={thumbUrl(insights.legend.avatarUrl, 96)} alt="" />
                      ) : (
                        nameInitials(insights.legend.name ?? '?', 2)
                      )}
                    </span>
                  </LegendWreath>
                  <span>
                    <small>{tn('geoGame.legend')}</small>
                    <b>{insights.legend.name ?? tn('common.angler')}</b>
                    <em>{tn('geoGame.legendDays', { count: `${insights.legend.count} ${tn('plural.catch', { count: insights.legend.count })}` })}</em>
                  </span>
                </button>
              )}
            </div>
          )}

          {story.last.length > 0 && (
            <div className="geo-story-block">
              <div className="geo-section-title">{tn('geoGame.lastCatches')}</div>
              <ol className="geo-timeline">
                {story.last.map((c, i) => (
                  <li key={c.id} style={{ '--i': i } as CSSProperties}>
                    <button className="geo-catch" onClick={() => onOpenCatch(c.id)}>
                      <span className="geo-catch-photo">
                        {/* eslint-disable-next-line @next/next/no-img-element -- catch thumbnail from storage */}
                        <img src={thumbUrl(c.photoUrl, 160)} alt="" loading="lazy" />
                      </span>
                      <span className="geo-catch-text">
                        <b>
                          {c.speciesName}
                          {sizeLabel(c.weightKg, c.lengthCm) && <i> · {sizeLabel(c.weightKg, c.lengthCm)}</i>}
                        </b>
                        <span>
                          {c.userName ?? tn('common.angler')} · {whenLabel(c.caughtAt, now)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </>
      ) : (
        <div className="geo-virgin">
          <b>{tn('geoGame.virgin')}</b>
          <span>{tn('geoGame.virginText')}</span>
        </div>
      )}
    </section>
  )
}

// The busiest three hours in a row, «18:00–21:00».
function bestWindow(hours: number[] | null): string | null {
  if (!hours || hours.reduce((a, b) => a + b, 0) < 3) return null
  let best = 0
  let at = 0
  for (let h = 0; h < 24; h++) {
    const sum = hours[h] + hours[(h + 1) % 24] + hours[(h + 2) % 24]
    if (sum > best) {
      best = sum
      at = h
    }
  }
  const hh = (n: number) => `${String(n % 24).padStart(2, '0')}:00`
  return `${hh(at)}–${hh(at + 3)}`
}


function HexIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round" aria-hidden>
      <path d="M2.5 12 7.25 3.8h9.5L21.5 12l-4.75 8.2h-9.5Z" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  )
}
function TargetIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
    </svg>
  )
}
function StarIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8Z" />
    </svg>
  )
}
function FlameIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2c1 3.4 4.5 5.4 4.5 9.6A4.6 4.6 0 0 1 12 16.3a4.3 4.3 0 0 1-4.4-4.2c0-1.6.7-2.7 1.6-3.7.1 1.4.8 2.3 1.8 2.6C10.3 8.4 10.6 5 12 2Zm0 20a7 7 0 0 1-7-7c0-1.4.4-2.7 1-3.8.5 3.4 3 5.6 6 5.6s5.6-2.2 6-5.6c.6 1.1 1 2.4 1 3.8a7 7 0 0 1-7 7Z" />
    </svg>
  )
}
function TrophyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 4h10v5a5 5 0 0 1-10 0Z" />
      <path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8" />
    </svg>
  )
}
function ClockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
}

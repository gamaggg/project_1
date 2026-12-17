'use client'

import { HexLoader } from '@/components/app-shell/HexLoader'
import { CoinIcon } from '@/components/app-shell/CoinIcon'
import { Fragment, useEffect, useRef, useState } from 'react'
import { useClanBoats, useClanRace } from '@/lib/supabase/queries'
import { thumbUrl } from '@/lib/supabase/imageUrl'
import { resolveCrest } from '@/lib/data/clanCrests'
import { BOAT_HEIGHT, RaceBoat, boatUnits, crewOf } from '@/components/app-shell/RaceBoat'
import { ChallengeCountdown } from '@/components/app-shell/ChallengeCountdown'
import { currentLocale, tn } from '@/lib/i18n/runtime'
import type { CityId } from '@/lib/data/city'
import { ClanWarRosterSheet } from '@/components/app-shell/ClanWarRosterSheet'
import type { ClanRace, ClanRaceEntry } from '@/lib/data/types'
import { nameInitials } from '@/lib/initials'

// How far along the river a clan's boat is, 0..1. A clan that crossed the
// line stays on it even if (in theory) its meters were later recounted.
// «Дальний заплыв» (no finish): pass the river's length (farTrack).
export function raceProgress(c: ClanRaceEntry, track?: number): number {
  if (track) return Math.max(0, Math.min(1, c.meters / Math.max(1, track)))
  if (c.finishedAt) return 1
  return Math.max(0, Math.min(1, c.meters / Math.max(1, c.finish)))
}

// «Дальний заплыв»: every boat is one size (there is no roster), and the river is as long as the last buoy
// (1000 m) or a bit longer than the leader, so a clan past the last buoy still has water ahead.
export const FAR_CREW = 3
// How many metres of river one screen shows in «Дальний заплыв»: start to the last buoy with a little water after it.
// The full battle screen scrolls past it; the small cards stop here and a boat that went further sits at the edge.
export const FAR_WINDOW = 1100
export function farTrack(clans: ClanRaceEntry[], buoys: ClanRace['buoys']): number {
  const last = Math.max(1000, ...buoys.map((b) => b.meters))
  const lead = Math.max(0, ...clans.map((c) => c.meters))
  return lead * 1.1 > last ? Math.ceil((lead * 1.1) / 100) * 100 : last
}

// The next buoy for a clan at `meters` — null once all are passed.
export function nextBuoy(meters: number, buoys: ClanRace['buoys']): ClanRace['buoys'][number] | null {
  return buoys.find((b) => b.meters > meters) ?? null
}

export function formatMeters(m: number): string {
  return m >= 10_000 ? `${(m / 1000).toLocaleString(currentLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${tn('fmt.km')}` : `${m.toLocaleString(currentLocale())} ${tn('fmt.m')}`
}

// The river itself: one lane per clan in race order, the start on the left
// and a chequered finish line on the right. Boats row in from the start on
// first paint, then glide when their position changes (transform only). All
// boats of one river share one scale (px per boat unit), chosen so the longest
// crew takes at most half of the track; each lane gets its own boat length
// (--boat), so the bow, not the stern, meets the finish line.
export function RaceRiver({
  clans,
  highlightId,
  onOpenClan,
  boatSize = 70,
  boatSkins,
  far,
  scroll = false,
}: {
  clans: ClanRaceEntry[]
  highlightId?: number | null
  onOpenClan?: (id: number) => void
  boatSize?: number
  // «Дальний заплыв»: one boat size, buoys instead of the finish line, the river as long as farTrack.
  far?: { buoys: ClanRace['buoys'] } | null
  // «Дальний заплыв» on the full battle screen: the river keeps one scale (FAR_WINDOW per screen) and scrolls
  // sideways when the leaders have gone further; an overview strip above shows the whole race.
  scroll?: boolean
  // The clan update: the boat a clan bought in its shop, by clan id — over what the server has (the viewer's own
  // clan, so a boat just put on shows at once).
  boatSkins?: Record<number, string | null | undefined>
}) {
  // Every clan's boat from the server (clan_equipped), so the full battle screen and every viewer see the same
  // boats as the clan's own tab.
  const { data: serverBoats } = useClanBoats()
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(340)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.clientWidth || 340)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 340))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const crews = clans.map((c) => (far ? FAR_CREW : crewOf(c.finish)))
  const track = Math.max(120, width - 42)
  // «Дальний заплыв»: smaller boats, so the river between the buoys has room to show who is ahead.
  const unit = Math.max(0.2, Math.min(boatSize / (far ? 105 : 80), (0.5 * track) / boatUnits(Math.max(3, ...crews))))
  const laneHeight = Math.round(BOAT_HEIGHT * unit) + 18
  const boatPx = boatUnits(far ? FAR_CREW : 3) * unit
  const scrolling = !!far && scroll
  const lead = Math.max(0, ...clans.map((c) => c.meters))
  // The river's length in metres: one screen (FAR_WINDOW), or — when it scrolls — up to the leader and 100 m on.
  const length = far ? (scrolling ? Math.max(FAR_WINDOW, Math.ceil((lead + 100) / 100) * 100) : FAR_WINDOW) : 0
  // Scrolling: the inner river is as many screens wide as the length needs (the same px per metre as one screen).
  const travel = Math.max(60, width - 42 - boatPx)
  const innerWidth = scrolling ? Math.round(42 + boatPx + (travel * length) / FAR_WINDOW) : width
  const innerTravel = innerWidth - 42 - boatPx
  const wide = scrolling && innerWidth > width + 4
  const scroller = useRef<HTMLDivElement>(null)
  const [sx, setSx] = useState(0)
  const touched = useRef(false)
  const dragging = useRef(false)
  const frame = useRef(0)
  const myClan = clans.find((c) => c.id === highlightId) ?? null
  const boatStart = (meters: number) => 30 + Math.min(1, meters / Math.max(1, length)) * innerTravel
  // Open on the viewer's own boat (the start when it is still near it), until the viewer scrolls themself.
  useEffect(() => {
    const el = scroller.current
    if (!el || !wide || touched.current) return
    const x = myClan ? Math.max(0, boatStart(myClan.meters) + boatPx / 2 - width / 2) : 0
    el.scrollLeft = x
    setSx(el.scrollLeft)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wide, innerWidth, width, myClan?.meters])
  const onScroll = () => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => setSx(scroller.current?.scrollLeft ?? 0))
  }
  const scrollToX = (x: number, smooth: boolean) => {
    const el = scroller.current
    if (!el) return
    touched.current = true
    el.scrollTo({ left: Math.max(0, x), behavior: smooth ? 'smooth' : 'auto' })
  }
  const scrollToBoat = (meters: number) => scrollToX(boatStart(meters) + boatPx / 2 - width / 2, true)

  // Buoy labels need room: when they would touch, the buoys the viewer's clan has still to reach keep theirs first
  // (nearest first), then the passed ones (latest first); a buoy without a label keeps its dot and line.
  const buoyLabels = new Set<number>()
  if (far) {
    const mine = myClan?.meters ?? 0
    const ahead = far.buoys.filter((b) => b.meters > mine)
    const behind = far.buoys.filter((b) => b.meters <= mine).reverse()
    const kept: number[] = []
    for (const b of [...ahead, ...behind]) {
      const at = b.meters / FAR_WINDOW
      if (kept.every((k) => Math.abs(k - at) >= 0.16)) {
        buoyLabels.add(b.meters)
        kept.push(at)
      }
    }
  }
  // Past the last buoy: a faint mark every 500 m, so the distance still reads.
  const marks: number[] = []
  if (scrolling && far) for (let m = Math.max(1000, ...far.buoys.map((b) => b.meters)) + 500; m < length; m += 500) marks.push(m)

  const lanes = clans.length === 0 ? (
    <div className="race-lane race-lane-empty">
      <span className="race-empty-text">{tn('race.noClans')}</span>
    </div>
  ) : (
    clans.map((c, i) => {
      const p = raceProgress(c, length || undefined)
      const primary = resolveCrest(c.crest).primary
      const mine = c.id === highlightId
      const Lane = onOpenClan ? 'button' : 'div'
      return (
        <Lane
          key={c.id}
          className={`race-lane${mine ? ' mine' : ''}${c.finishedAt ? ' finished' : ''}`}
          style={{ ['--c' as string]: primary, ['--p' as string]: p, ['--i' as string]: i, ['--boat' as string]: `${boatUnits(crews[i]) * unit}px`, ['--wl' as string]: `${Math.round(13 * unit) + 1}px` }}
          onClick={onOpenClan ? () => onOpenClan(c.id) : undefined}
          aria-label={far ? tn('race.laneAriaFar', { place: tn('race.place', { rank: c.rank }), name: c.name, done: formatMeters(c.meters) }) : tn('race.laneAria', { place: tn('race.place', { rank: c.rank }), name: c.name, done: formatMeters(c.meters), total: formatMeters(c.finish) })}
        >
          {!scrolling && <span className="race-lane-rank">{c.rank}</span>}
          <span className="race-track">
            <span className="race-boat-pos">
              <span className="race-trail" />
              <span className="race-boat-bob">
                <RaceBoat crest={c.crest} crew={crews[i]} unit={unit} name={c.name} skin={boatSkins?.[c.id] ?? serverBoats?.[c.id] ?? null} />
              </span>
              {/* Crossed the line: sparks around the boat, which rests and glows. */}
              {c.finishedAt && (
                <>
                  <span className="race-spark s1" aria-hidden />
                  <span className="race-spark s2" aria-hidden />
                  <span className="race-spark s3" aria-hidden />
                </>
              )}
            </span>
          </span>
          {/* A small card's river ends at FAR_WINDOW: a boat that went further rests at the edge with its metres. */}
          {far && !scrolling && c.meters > length && <span className="race-far-over">{formatMeters(c.meters)}</span>}
          {mine && !scrolling && <span className="race-lane-you">{tn('race.you')}</span>}
        </Lane>
      )
    })
  )

  const buoyEls = far?.buoys.map((b) => (
    <div key={b.meters} className={`race-buoy${clans.some((c) => c.meters >= b.meters) ? ' passed' : ''}${b.meters / length > 0.85 ? ' end' : ''}`} style={{ ['--b' as string]: b.meters / length }} aria-hidden>
      {buoyLabels.has(b.meters) && (
        <span className="race-buoy-label">
          {formatMeters(b.meters)}
          <b>
            +{b.coins}
            <CoinIcon size={16} className="race-buoy-coin" />
          </b>
        </span>
      )}
      <span className="race-buoy-dot" />
    </div>
  ))
  const head = (
    <div className="race-river-head">
      <span>{tn('race.start')}</span>
      {/* «Дальний заплыв»: no finish — the buoys name the distances. */}
      {!far && <span>{tn('race.finish')}</span>}
    </div>
  )
  const riverStyle = { ['--boat' as string]: `${boatPx}px`, ['--lane' as string]: `${laneHeight}px` }

  if (!scrolling) {
    return (
      <div ref={ref} className={`race-river${far ? ' far' : ''}`} style={riverStyle}>
        <div className="race-river-flow" aria-hidden />
        {head}
        {/* The buoys: a dashed line across the river where a bow has to reach, its metres and coins on top. */}
        {buoyEls}
        {lanes}
        {!far && <div className="race-finish" aria-hidden />}
      </div>
    )
  }

  // What is off the screen: a boat ahead of it gets a tag at the right end of its lane, one behind it at the left;
  // a tap scrolls the river to it.
  const viewL = sx + 34
  const viewR = sx + width
  const offs = clans.map((c) => {
    const start = boatStart(c.meters)
    return start > viewR - 16 ? 'right' : start + boatPx < viewL ? 'left' : null
  })
  const overviewJump = (e: React.PointerEvent<HTMLDivElement>, smooth: boolean) => {
    const r = e.currentTarget.getBoundingClientRect()
    const f = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)))
    scrollToX(f * innerWidth - width / 2, smooth)
  }

  return (
    <>
      {wide && far && (
        <div
          className="race-overview"
          aria-hidden
          onPointerDown={(e) => {
            dragging.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
            overviewJump(e, true)
          }}
          onPointerMove={(e) => dragging.current && overviewJump(e, false)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          <span className="race-ov-line" />
          {far.buoys.map((b) => (
            <span key={b.meters} className="race-ov-buoy" style={{ left: `${(b.meters / length) * 100}%` }} />
          ))}
          <span className="race-ov-frame" style={{ left: `${(sx / innerWidth) * 100}%`, width: `${(width / innerWidth) * 100}%` }} />
          {[...clans].reverse().map((c) => (
            <span
              key={c.id}
              className={`race-ov-dot${c.id === highlightId ? ' mine' : ''}${c.rank === 1 ? ' lead' : ''}`}
              style={{ left: `${(Math.min(c.meters, length) / length) * 100}%`, ['--c' as string]: resolveCrest(c.crest).primary }}
            />
          ))}
        </div>
      )}
      <div ref={ref} className={`race-river far scroll${wide && sx > 2 ? ' can-l' : ''}${wide && sx < innerWidth - width - 2 ? ' can-r' : ''}`} style={riverStyle}>
        <div className="race-river-flow" aria-hidden />
        <div
          ref={scroller}
          className="race-scroll"
          onScroll={onScroll}
          onPointerDown={() => (touched.current = true)}
          onWheel={() => (touched.current = true)}
        >
          <div className="race-scroll-in" style={{ width: innerWidth }}>
            {head}
            {buoyEls}
            {marks.map((m) => (
              <div key={m} className="race-mark" style={{ ['--b' as string]: m / length }} aria-hidden>
                <span className="race-mark-label">{formatMeters(m)}</span>
              </div>
            ))}
            {lanes}
          </div>
        </div>
        {/* The places stay on the left while the river scrolls under them. */}
        <div className="race-ranks" aria-hidden>
          {clans.map((c) => (
            <div key={c.id} className={`race-rank-row${c.id === highlightId ? ' mine' : ''}`}>
              <span className="race-lane-rank">{c.rank}</span>
              {c.id === highlightId && <span className="race-lane-you">{tn('race.you')}</span>}
            </div>
          ))}
        </div>
        {clans.map((c, i) =>
          offs[i] ? (
            <button
              key={c.id}
              type="button"
              className={`race-off ${offs[i]}`}
              style={{ top: `calc(44px + ${i} * var(--lane))`, ['--c' as string]: resolveCrest(c.crest).primary }}
              onClick={() => scrollToBoat(c.meters)}
            >
              {offs[i] === 'left' && <span aria-hidden>←</span>}
              <span className="race-off-name">{c.name}</span>
              <b>{formatMeters(c.meters)}</b>
              {offs[i] === 'right' && <span aria-hidden>→</span>}
            </button>
          ) : null,
        )}
      </div>
    </>
  )
}

// The sign-up weeks: this clan's own state of the battle. Not started — the
// leader / a co-leader gets «Участвовать в битве кланов» (the roster sheet), the
// others are told who opens it; started — who is in the roster and whether the
// viewer is. Nothing for another clan, nothing before the sign-up weeks begin.
export function ClanWarCard({ race, clanId }: { race: ClanRace; clanId: number }) {
  const [picking, setPicking] = useState(false)
  if (!race.warMode || race.myClanId !== clanId) return null

  if (race.myWar) {
    const w = race.myWar
    // The leader / a co-leader can add the players who are not in yet — until the clan has finished.
    const finished = !!race.clans.find((c) => c.id === clanId)?.finishedAt
    const canAdd = (race.myRole === 'leader' || race.myRole === 'co_leader') && w.size < race.myClanActive && !finished
    return (
      <div className="clan-card war-card in" data-tour="war-card">
        <div className="clan-card-title">{tn('race.warRosterCount', { players: tn('race.warPlayers', { count: w.size }) })}</div>
        <div className="war-roster-faces">
          {w.roster.slice(0, 12).map((m) => (
            <span key={m.userId} className="avatar war-roster-face" title={m.displayName}>
              {m.avatarUrl ? <img src={thumbUrl(m.avatarUrl, 96)} alt="" loading="lazy" decoding="async" /> : nameInitials(m.displayName, 1)}
            </span>
          ))}
          {w.roster.length > 12 && <span className="war-roster-more">+{w.roster.length - 12}</span>}
        </div>
        <div className={`war-me${w.meIn ? ' in' : ''}`}>{w.meIn ? tn('race.warMeIn') : tn('race.warMeOut')}</div>
        {canAdd && (
          <button type="button" className="clan-mini-btn war-add-btn" onClick={() => setPicking(true)}>
            {tn('race.warAddBtn')}
          </button>
        )}
        {picking && <ClanWarRosterSheet clanId={clanId} mode="add" onClose={() => setPicking(false)} />}
      </div>
    )
  }

  const tooSmall = race.myClanActive < 3
  return (
    <div className="clan-card war-card" data-tour="war-card">
      <div className="war-card-kicker">{tn('race.warKicker')}</div>
      <div className="war-card-title">{tn('race.warCardTitle')}</div>
      <p className="war-card-lead">{race.canStart ? tn('race.warLeadLeader') : tooSmall ? tn('race.warTooSmall') : tn('race.warLeadMember')}</p>
      {race.canStart && (
        <button className="btn-primary war-card-btn" onClick={() => setPicking(true)}>
          {tn('race.warJoinBtn')}
        </button>
      )}
      {picking && <ClanWarRosterSheet clanId={clanId} onClose={() => setPicking(false)} />}
    </div>
  )
}

// Clan screen «Битва» tab — the river with this clan's lane lit up, its
// own line, and the way into the full regatta screen.
export function ClanRacePreview({ city, clanId, onOpenRace, boatSkins }: { city: CityId; clanId: number; onOpenRace: () => void; boatSkins?: Record<number, string | null | undefined> }) {
  const { data: race, isLoading } = useClanRace(city, true)
  if (isLoading || !race) return <div className="clan-soon">{isLoading ? <HexLoader size={0.55} /> : tn('common.noData')}</div>

  const mine = race.clans.find((c) => c.id === clanId) ?? null
  // Up to five lanes, always including this clan's.
  let lanes = race.clans.slice(0, 5)
  if (mine && !lanes.some((c) => c.id === mine.id)) lanes = [...race.clans.slice(0, 4), mine]

  return (
    <div className="clan-tab-body">
      <div className="race-card race-card-preview" onClick={onOpenRace}>
        <div className="race-card-head">
          <div>
            <div className="race-kicker">{tn('race.weekKicker')}</div>
            <div className="race-card-title">{mine ? raceHeadline(mine, race) : tn('race.noBoat')}</div>
          </div>
          <ChallengeCountdown endsAt={race.weekEnd} />
        </div>
        <RaceRiver clans={lanes} highlightId={clanId} boatSize={62} boatSkins={boatSkins} far={race.farMode ? { buoys: race.buoys } : null} />
        <div className="race-card-line">
          <span>
            {mine ? (
              race.farMode ? (
                <>
                  <b>{formatMeters(mine.meters)}</b> · {farBuoyLine(mine.meters, race.buoys)}
                </>
              ) : (
                <>
                  <b>{formatMeters(mine.meters)}</b> {tn('race.of', { total: formatMeters(mine.finish) })}
                </>
              )
            ) : (
              tn('race.clansCount', { count: race.clans.length })
            )}
          </span>
          <button
            className="race-card-open"
            onClick={(e) => {
              e.stopPropagation()
              onOpenRace()
            }}
          >
            {tn('race.open')}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>
      {/* Each member's metres this week — like the chest's points (the server
          counts them for the viewer's own clan only). */}
      <ClanWarCard race={race} clanId={clanId} />
      {/* Before the battle is opened there are no rowers to list. */}
      {race.myClanId === clanId && !(race.warMode && !race.myWar) && <RaceRowers rowers={race.myRowers} />}
      <RaceRulesCard signup={race.warMode} far={race.farMode ? race.buoys : null} />
    </div>
  )
}

// «до буя 600 м ещё 120 м» / «все буи пройдены».
export function farBuoyLine(meters: number, buoys: ClanRace['buoys']): string {
  const next = nextBuoy(meters, buoys)
  return next ? tn('race.farToBuoy', { buoy: formatMeters(next.meters), left: formatMeters(next.meters - meters) }) : tn('race.farAllBuoys')
}

function RaceRowers({ rowers }: { rowers: ClanRace['myRowers'] }) {
  const max = Math.max(1, ...rowers.map((r) => r.meters))
  return (
    <div className="clan-card">
      <div className="clan-card-title">{tn('race.contribution')}</div>
      {rowers.length === 0 ? (
        <div className="clan-empty" style={{ padding: '14px 0' }}>
          {tn('race.noRowers')}
        </div>
      ) : (
        rowers.map((r, i) => (
          <div key={r.userId} className="clan-member-row" style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}>
            <div className="avatar clan-member-avatar" style={{ cursor: 'default' }}>
              {r.avatarUrl ? <img src={thumbUrl(r.avatarUrl, 96)} alt="" loading="lazy" decoding="async" /> : nameInitials(r.displayName, 1)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="clan-member-name">{r.displayName}</div>
              <div className="clan-contrib-bar">
                <div className="clan-contrib-fill" style={{ transform: `scaleX(${r.meters / max})`, animationDelay: `${Math.min(i, 12) * 50}ms` }} />
              </div>
            </div>
            <div className="clan-member-stats">
              <b>{r.meters}</b>
              <span>{tn('fmt.m')}</span>
            </div>
          </div>
        ))
      )}
    </div>
  )
}

export function raceHeadline(c: ClanRaceEntry, race: ClanRace): string {
  const solo = race.clans.length < 2
  // «Дальний заплыв»: no finish — the place, or the metres for a clan alone in the city.
  if (race.farMode) return solo ? tn('race.farMeters', { m: formatMeters(c.meters) }) : tn('race.placeOf', { rank: c.rank, total: race.clans.length })
  if (c.finishedAt) return solo ? tn('race.doneAll') : tn('race.finishPlace', { place: tn('race.place', { rank: c.rank }) })
  if (solo) return tn('race.pctPath', { pct: Math.floor(raceProgress(c) * 100) })
  return tn('race.placeOf', { rank: c.rank, total: race.clans.length })
}

type HowStep = 'roster' | 'meters' | 'finish' | 'prize'
const HOW_STEPS: HowStep[] = ['roster', 'meters', 'finish', 'prize']
const HOW_ACTIONS: { key: 'ruleCatch' | 'ruleChallenge' | 'ruleClaim' | 'ruleSteal'; m: number }[] = [
  { key: 'ruleCatch', m: 10 },
  { key: 'ruleChallenge', m: 20 },
  { key: 'ruleClaim', m: 30 },
  { key: 'ruleSteal', m: 50 },
]
const DAY_CAP = 150

// «How the battle goes» for the sign-up weeks: four steps you can tap through,
// each with something to play with — tap the actions and watch the day's metres
// fill to the 150 m limit, change the roster size and see how long the finish is.
function RaceHowCard() {
  const [step, setStep] = useState<HowStep>('roster')
  const [day, setDay] = useState(0)
  const [players, setPlayers] = useState(5)
  const capped = day >= DAY_CAP
  const idx = HOW_STEPS.indexOf(step)

  return (
    <div className="clan-card race-how" data-tour="race-how">
      <div className="clan-card-title">{tn('race.howTitle')}</div>
      <div className="race-how-steps" role="tablist">
        {HOW_STEPS.map((s, i) => (
          <button key={s} type="button" role="tab" aria-selected={s === step} className={`race-how-step${s === step ? ' on' : ''}${i < idx ? ' past' : ''}`} onClick={() => setStep(s)}>
            <span className="race-how-num">{i + 1}</span>
            <span className="race-how-label">{s === 'roster' ? tn('race.howStep1') : s === 'meters' ? tn('race.howStep2') : s === 'finish' ? tn('race.howStep3') : tn('race.howStep4')}</span>
          </button>
        ))}
      </div>

      <div key={step} className="race-how-panel">
        {step === 'roster' && (
          <>
            <p className="race-how-line" style={{ marginTop: 0 }}>{tn('race.howRoster1')}</p>
            <p className="race-how-line">{tn('race.howRoster2')}</p>
            <p className="race-how-line soft">{tn('race.howRoster3')}</p>
          </>
        )}

        {step === 'meters' && (
          <>
            <p className="race-how-line soft" style={{ marginTop: 0 }}>{tn('race.howMetersHint')}</p>
            <div className="race-how-tiles">
              {HOW_ACTIONS.map((a) => (
                <button key={a.key} type="button" className="race-how-tile" disabled={capped} onClick={() => setDay((d) => Math.min(DAY_CAP, d + a.m))}>
                  <span>{tn(`race.${a.key}`)}</span>
                  <b>+{a.m} {tn('fmt.m')}</b>
                </button>
              ))}
            </div>
            <div className="race-how-gauge">
              <div className="race-how-gauge-bar">
                <span style={{ transform: `scaleX(${day / DAY_CAP})` }} className={capped ? 'full' : ''} />
              </div>
              <div className="race-how-gauge-row">
                <span>{tn('race.howDay', { m: day, cap: DAY_CAP })}</span>
                <button type="button" className="race-how-reset" style={{ visibility: day > 0 ? 'visible' : 'hidden' }} tabIndex={day > 0 ? 0 : -1} onClick={() => setDay(0)}>
                  {tn('race.howReset')}
                </button>
              </div>
              {/* One note slot of a fixed height, so the block never jumps while you tap. */}
              <div className={`race-how-capnote${capped ? ' on' : ''}`}>{capped ? tn('race.howCapReached') : tn('race.howDayLimit')}</div>
            </div>
          </>
        )}

        {step === 'finish' && (
          <>
            <div className="race-how-stepper">
              <span>{tn('race.howFinishLabel')}</span>
              <span className="race-how-count">
                <button type="button" aria-label="−" disabled={players <= 3} onClick={() => setPlayers((n) => Math.max(3, n - 1))}>−</button>
                <b>{players}</b>
                <button type="button" aria-label="+" disabled={players >= 30} onClick={() => setPlayers((n) => Math.min(30, n + 1))}>+</button>
              </span>
            </div>
            <div className="race-how-finish">
              <div className="race-how-finish-total">{tn('race.howFinishResult', { total: formatMeters(players * 200) })}</div>
              <div className="race-how-finish-bar" aria-hidden>
                <span style={{ transform: `scaleX(${Math.min(1, (players * 200) / 6000)})` }} />
              </div>
            </div>
            <p className="race-how-line soft">{tn('race.howFinishNote')}</p>
          </>
        )}

        {step === 'prize' && (
          <>
            <p className="race-how-line" style={{ marginTop: 0 }}>{tn('race.howPrizeFinish')}</p>
            <p className="race-how-line soft">{tn('race.howPrizePlaces')}</p>
            <div className="race-how-places">
              {[
                { rank: 1, coins: 120 },
                { rank: 2, coins: 60 },
                { rank: 3, coins: 30 },
              ].map((r) => (
                <span key={r.rank} className={`race-how-place p${r.rank}`}>
                  <i>{r.rank}</i>
                  <b>+{r.coins}</b>
                </span>
              ))}
            </div>
            <p className="race-how-line soft">{tn('race.howPrizeClan')}</p>
          </>
        )}
      </div>
    </div>
  )
}

// «Дальний заплыв»: what moves the boat, the daily limit, the buoys and the places — no roster, no finish.
function FarRulesCard({ buoys }: { buoys: ClanRace['buoys'] }) {
  return (
    <div className="clan-card race-rules">
      <div className="clan-card-title">{tn('race.farRulesTitle')}</div>
      <p className="race-rule-note" style={{ marginTop: 0, marginBottom: 10 }}>
        {tn('race.farRulesLead')}
      </p>
      <div className="race-rule-grid">
        {HOW_ACTIONS.map((a) => (
          <Fragment key={a.key}>
            <span>{tn(`race.${a.key}`)}</span>
            <b>+{a.m} {tn('fmt.m')}</b>
          </Fragment>
        ))}
      </div>
      <p className="race-rule-note">{tn('race.farRuleCap')}</p>
      <div className="clan-card-title" style={{ marginTop: 14 }}>
        {tn('race.farBuoysTitle')}
      </div>
      <div className="race-rule-grid">
        {buoys.map((b) => (
          <Fragment key={b.meters}>
            <span>{tn('race.farBuoyRow', { m: formatMeters(b.meters) })}</span>
            <b>+{b.coins}</b>
          </Fragment>
        ))}
      </div>
      <p className="race-rule-note">{tn('race.farRulePlaces')}</p>
      <p className="race-rule-note">{tn('race.farRuleWho')}</p>
    </div>
  )
}

export function RaceRulesCard({ signup = false, far = null }: { signup?: boolean; far?: ClanRace['buoys'] | null }) {
  if (far) return <FarRulesCard buoys={far} />
  if (signup) return <RaceHowCard />
  return (
    <div className="clan-card race-rules">
      <div className="clan-card-title">{tn('race.rulesTitle')}</div>
      {signup && <p className="race-rule-note" style={{ marginTop: 0, marginBottom: 10 }}>{tn('race.ruleRoster')}</p>}
      <div className="race-rule-grid">
        <span>{tn('race.ruleCatch')}</span>
        <b>+10 {tn('fmt.m')}</b>
        <span>{tn('race.ruleChallenge')}</span>
        <b>+20 {tn('fmt.m')}</b>
        <span>{tn('race.ruleClaim')}</span>
        <b>+30 {tn('fmt.m')}</b>
        <span>{tn('race.ruleSteal')}</span>
        <b>+50 {tn('fmt.m')}</b>
      </div>
      <p className="race-rule-note">
        {tn('race.ruleCap')}
      </p>
      <p className="race-rule-note">
        {tn('race.ruleResults')}
      </p>
    </div>
  )
}

function shortLeft(ms: number): string {
  if (ms <= 0) return tn('race.leftNight')
  const minutes = Math.floor(ms / 60_000)
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  if (d >= 1) return tn('race.leftDH', { d, h })
  if (h >= 1) return tn('race.leftH', { h })
  return tn('race.leftM', { m: minutes % 60 })
}

// Map plaque for clan members: where their boat is right now. Only mounted
// for someone in a clan, so nobody else pays for the extra request.
export function MapRacePill({ city, clanId, onOpen }: { city: CityId; clanId: number; onOpen: () => void }) {
  const { data: race } = useClanRace(city, true)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5 * 60_000)
    return () => clearInterval(id)
  }, [])
  const mine = race?.clans.find((c) => c.id === clanId)
  if (!race) return null
  // Sign-up weeks, the clan has not opened the war: «Битва не начата» — the leader is asked to start.
  const notStarted = race.warMode && !mine && race.myClanId === clanId
  if (!mine && !notStarted) return null
  const progress = mine ? raceProgress(mine, race.farMode ? farTrack(race.clans, race.buoys) : undefined) : 0
  const status = !mine
    ? tn('race.warStatusNot')
    : race.farMode
      ? race.clans.length < 2
        ? formatMeters(mine.meters)
        : tn('race.place', { rank: mine.rank })
    : mine.finishedAt
      ? tn('race.statusFinish')
      : race.clans.length < 2
        ? tn('race.pctShort', { pct: Math.floor(progress * 100) })
        : tn('race.place', { rank: mine.rank })
  const startable = !mine && race.canStart
  const left = startable ? tn('race.warPillStart') : shortLeft(new Date(race.weekEnd).getTime() - now)
  // The brand-orange card is the one thing on the map that isn't a sector
  // or a control — it has to read at a glance over both sea and land.
  return (
    <button data-tour="race-pill" className={`map-race-pill tap-scale${startable ? ' has-cta' : ''}`} onClick={onOpen} aria-label={tn('race.pillAria', { status, left })}>
      <span className="map-race-pill-icon" aria-hidden>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
          <path d="m13 19 6-6M16 16l4 4M19 21l2-2" />
          <path d="M14.5 6.5 18 3h3v3l-3.5 3.5" />
          <path d="m5 14 4 4M7 17l-3 3M3 19l2 2" />
        </svg>
      </span>
      <span className="map-race-pill-body">
        <span className="map-race-pill-row">
          <span className="map-race-pill-title">{tn('race.pillTitle')}</span>
          {mine && <b className="map-race-pill-status">{status}</b>}
          {!startable && <span className="map-race-pill-left">{left}</span>}
        </span>
        {/* Not started: «не начата» on the second line, and no strip — there is nothing to fill. */}
        {mine ? (
          <span className="map-race-pill-track">
            <span className="map-race-pill-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
          </span>
        ) : (
          <b className="map-race-pill-status map-race-pill-status-line">{status}</b>
        )}
      </span>
      {/* To the leader of a clan not in the battle: a white button, not a time. */}
      {startable && <span className="map-race-pill-cta">{left}</span>}
      {/* The white button says it already — no arrow beside it. */}
      {!startable && (
        <svg className="map-race-pill-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 6l6 6-6 6" />
        </svg>
      )}
    </button>
  )
}

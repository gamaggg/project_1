'use client'

import { HexLoader } from '@/components/app-shell/HexLoader'
import { thumbUrl } from '@/lib/supabase/imageUrl'
import { useClanFrames, useClanRace } from '@/lib/supabase/queries'
import { PullIndicator, pullShift, usePullToRefresh } from '@/components/app-shell/PullToRefresh'
import { BackButton } from '@/components/app-shell/BackButton'
import { FramedCrest } from '@/components/clan2/ClanItems'
import { ChallengeCountdown } from '@/components/app-shell/ChallengeCountdown'
import { ClanWarCard, RaceRiver, RaceRulesCard, farBuoyLine, farTrack, formatMeters, raceHeadline, raceProgress } from '@/components/app-shell/ClanRace'
import { currentLocale, tn } from '@/lib/i18n/runtime'
import type { CityId } from '@/lib/data/city'
import { nameInitials } from '@/lib/initials'
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { BattleSwitch, type BattleMode } from '@/components/voyage/BattleSwitch'
import { useWorldVoyage } from '@/lib/supabase/queries/voyage'

// Кругосветка (18.12.2026): глобус Mapbox грузится, только когда его открыли.
const VoyageLayer = dynamic(() => import('@/components/voyage/VoyageLayer').then((m) => m.VoyageLayer), { ssr: false })
const VoyageTour = dynamic(() => import('@/components/voyage/VoyageTour').then((m) => m.VoyageTour), { ssr: false })
import { VOYAGE_OPEN_FLAG } from '@/lib/voyage/text'

function finishTime(iso: string): string {
  return new Date(iso).toLocaleString(currentLocale(), { weekday: 'short', hour: '2-digit', minute: '2-digit' })
}

// Full regatta: the whole city's river, the viewer's own day and clan crew,
// the standings and last week's podium. One RPC (get_clan_race), refetched
// when the screen is opened again after a minute (staleTime).
export function ClanRaceScreen({
  city,
  onBack,
  onOpenClan,
  onOpenUser,
  onOpenClans,
  active = true,
}: {
  city: CityId
  active?: boolean
  onBack: () => void
  onOpenClan: (id: number) => void
  onOpenUser: (id: string) => void
  onOpenClans: () => void
}) {
  const { data: race, isLoading, refetch } = useClanRace(city, true)
  // The frame each clan wears (its clan shop), as in the clan lists and the rating.
  const { data: frames = {} } = useClanFrames()
  const { ref: ptrRef, pull, dragging, refreshing } = usePullToRefresh(() => refetch())
  const mine = race?.clans.find((c) => c.id === race.myClanId) ?? null
  const todayPct = race ? Math.min(1, race.myToday / Math.max(1, race.dailyCap)) : 0
  const maxRower = Math.max(1, ...(race?.myRowers.map((r) => r.meters) ?? []))
  // «Дальний заплыв»: the standings' bars are measured against the river's length, not each clan's finish.
  const track = race?.farMode ? farTrack(race.clans, race.buoys) : undefined

  // Кругосветку подгружаем заранее, пока открыт экран битвы: переключатель открывает глобус уже с данными.
  useWorldVoyage(active)
  // «Неделя | Кругосветка»: слой с глобусом живёт, пока выбран или пока круг ещё сворачивается.
  const [mode, setMode] = useState<BattleMode>('week')
  const [layer, setLayer] = useState(false)
  const [origin, setOrigin] = useState<DOMRect | null>(null)
  const worldBtn = useRef<HTMLButtonElement>(null)
  const openWorld = () => {
    setOrigin(worldBtn.current?.getBoundingClientRect() ?? null)
    setMode('world')
    setLayer(true)
  }
  const pick = (m: BattleMode) => (m === 'world' ? openWorld() : setMode('week'))
  // Ушли с экрана — в следующий раз он снова открывается на неделе (кроме ссылки из уведомления).
  useEffect(() => {
    if (!active) {
      setMode('week')
      setLayer(false)
      return
    }
    // Ссылка из уведомления Кругосветки (?race=1&voyage=1): экран открывается сразу на глобусе.
    try {
      if (sessionStorage.getItem(VOYAGE_OPEN_FLAG)) {
        sessionStorage.removeItem(VOYAGE_OPEN_FLAG)
        openWorld()
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  return (
    <>
      <div className="header-row">
        <BackButton onClick={onBack} registerNative={false} />
        <div style={{ fontWeight: 800, fontSize: 15 }}>{tn('race.title')}</div>
        <div style={{ width: 36 }} />
      </div>
      <div className="screen-inner race-screen" ref={ptrRef} style={pullShift(pull, dragging)}>
        <PullIndicator pull={pull} refreshing={refreshing} />
        <BattleSwitch mode={mode} onChange={pick} refs={[null, worldBtn]} tourTarget />
        {isLoading || !race ? (
          <div className="clan-soon">{isLoading ? <HexLoader size={0.55} /> : tn('common.noData')}</div>
        ) : (
          <>
            <div className="race-card race-hero">
              <div className="race-card-head">
                <div>
                  <div className="race-kicker">{tn('race.thisWeek')}</div>
                  <div className="race-hero-title">{mine ? raceHeadline(mine, race) : race.farMode ? tn('race.farWhoFirst') : tn('race.whoFirst')}</div>
                </div>
                <ChallengeCountdown endsAt={race.weekEnd} />
              </div>
              <p className="race-hero-sub">{race.farMode ? tn('race.farHeroSub') : tn('race.heroSub')}</p>
              <RaceRiver clans={race.clans} highlightId={race.myClanId} onOpenClan={onOpenClan} far={race.farMode ? { buoys: race.buoys } : null} scroll />
              {mine && race.farMode && <div className="race-far-next">{farBuoyLine(mine.meters, race.buoys)}</div>}
            </div>

            {mine ? (
              <div className="race-today">
                <div className="race-today-ring">
                  <svg viewBox="0 0 44 44" width="56" height="56" aria-hidden>
                    <circle cx="22" cy="22" r="18" fill="none" stroke="#E9EEF1" strokeWidth="5" />
                    {todayPct > 0 && (
                      <circle className="race-today-arc" cx="22" cy="22" r="18" fill="none" stroke="#1E8FB5" strokeWidth="5" strokeLinecap="round" pathLength={100} strokeDasharray={`${todayPct * 100} 100`} />
                    )}
                  </svg>
                  <span>{race.myToday}</span>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="race-today-title">
                    {tn('race.todayPrefix')} <b>{race.myToday} {tn('fmt.m')}</b> {tn('race.of', { total: race.dailyCap })}
                  </div>
                  <div className="race-today-sub">
                    {race.myToday >= race.dailyCap
                      ? tn('race.capReached')
                      : race.myToday === 0
                        ? tn('race.oneCatch')
                        : tn('race.moreToday', { m: race.dailyCap - race.myToday })}
                  </div>
                </div>
              </div>
            ) : race.myClanId != null ? null : (
              <div className="race-join">
                <div style={{ flex: 1 }}>
                  <div className="race-today-title">{tn('race.notInClan')}</div>
                  <div className="race-today-sub">{tn('race.notInClanHint')}</div>
                </div>
                <button className="clan-mini-btn ok" onClick={onOpenClans}>
                  {tn('race.clans')}
                </button>
              </div>
            )}

            {race.myClanId != null && <ClanWarCard race={race} clanId={race.myClanId} />}

            {race.clans.length > 0 && (
              <div className="clan-card">
                <div className="clan-card-title">{tn('race.standings')}</div>
                {race.clans.map((c, i) => (
                  <button key={c.id} className={`race-standing${c.id === race.myClanId ? ' mine' : ''}`} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }} onClick={() => onOpenClan(c.id)}>
                    <span className="clan-list-rank">{c.rank}</span>
                    <FramedCrest crest={c.crest} frame={frames[c.id]} size={34} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="clan-list-name">{c.name}</span>
                      <span className="race-standing-bar">
                        <span className="race-standing-fill" style={{ transform: `scaleX(${raceProgress(c, track)})` }} />
                      </span>
                    </span>
                    <span className="race-standing-meters">
                      {race.farMode ? (
                        <b>{formatMeters(c.meters)}</b>
                      ) : c.finishedAt ? (
                        <>
                          <span className="race-finished-chip">{tn('race.finish')}</span>
                          <span>{finishTime(c.finishedAt)}</span>
                        </>
                      ) : (
                        <>
                          <b>{formatMeters(c.meters)}</b>
                          <span>{tn('race.of', { total: formatMeters(c.finish) })}</span>
                        </>
                      )}
                    </span>
                  </button>
                ))}
                {race.clans.length === 1 && <div className="race-solo-note">{race.farMode ? tn('race.farSoloNote') : tn('race.soloNote')}</div>}
              </div>
            )}

            {mine && (
              <div className="clan-card">
                <div className="clan-card-title">{tn('race.rowersTitle')}</div>
                {race.myRowers.length === 0 ? (
                  <div className="clan-empty" style={{ padding: '14px 0' }}>
                    {tn('race.noRowersFirst')}
                  </div>
                ) : (
                  race.myRowers.map((r, i) => (
                    <button key={r.userId} className="clan-member-row race-rower" style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }} onClick={() => onOpenUser(r.userId)}>
                      <span className="avatar clan-member-avatar">
                        {r.avatarUrl ? <img src={thumbUrl(r.avatarUrl, 96)} alt="" loading="lazy" decoding="async" /> : nameInitials(r.displayName, 1)}
                      </span>
                      <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                        <span className="clan-member-name">{r.displayName}</span>
                        <span className="clan-contrib-bar" style={{ display: 'block' }}>
                          <span className="race-rower-fill" style={{ transform: `scaleX(${r.meters / maxRower})` }} />
                        </span>
                      </span>
                      <span className="clan-member-stats">
                        <b>{r.meters}</b>
                        <span>{tn('fmt.m')}</span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {race.lastWeek.length > 0 && (
              <div className="clan-card">
                <div className="clan-card-title">{tn('race.lastWeek')}</div>
                <div className="clan-podium" style={{ marginTop: 22 }}>
                  {[race.lastWeek.find((c) => c.place === 2), race.lastWeek.find((c) => c.place === 1), race.lastWeek.find((c) => c.place === 3)].map((c, i) =>
                    c ? (
                      <button key={c.id} className={`clan-podium-item${i === 1 ? ' first' : ''}`} onClick={() => onOpenClan(c.id)}>
                        <FramedCrest crest={c.crest} frame={frames[c.id]} size={i === 1 ? 64 : 48} shine={i === 1} />
                        <span className="clan-podium-place">{c.place}</span>
                        <span className="clan-podium-name">{c.name}</span>
                        <span className="clan-podium-trophies">{c.far ? formatMeters(c.meters) : c.finished ? tn('race.arrived') : tn('race.pctShort', { pct: Math.floor((c.meters / Math.max(1, c.finish)) * 100) })}</span>
                      </button>
                    ) : (
                      <div key={`empty-${i}`} className="clan-podium-item" aria-hidden />
                    )
                  )}
                </div>
              </div>
            )}

            <RaceRulesCard signup={race.warMode} far={race.farMode ? race.buoys : null} />
          </>
        )}
      </div>
      {active && layer && <VoyageLayer open={mode === 'world'} origin={origin} onWeek={() => setMode('week')} onBack={onBack} onFindClan={onOpenClans} onClosed={() => setLayer(false)} />}
      {active && <VoyageTour />}
    </>
  )
}

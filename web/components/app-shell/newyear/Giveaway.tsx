'use client'

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { KitPreview } from '@/components/app-shell/GlShop'
import { GL_FAMILIES, glPresetOf } from '@/components/app-shell/glFamilies'
import { CoinIcon } from '@/components/app-shell/CoinIcon'
import { LiveCoinBalance } from '@/components/app-shell/CoinCountUp'
import { useAuth } from '@/components/providers/AuthProvider'
import { useEquipShopItem, useProfile } from '@/lib/supabase/queries'
import { useGiveaway } from '@/lib/supabase/queries/giveaway'
import { useSetHeroBgPreset } from '@/lib/supabase/queries/glPresets'
import { NY_KIT, splitHeroBg } from '@/lib/data/glKits'
import { CITIES, type CityId } from '@/lib/data/city'
import { thumbUrl } from '@/lib/supabase/imageUrl'
import { openExternal } from '@/lib/openExternal'
import { NewYearSnowfall } from '@/components/app-shell/newyear/NewYearLoading'
import { useNow } from '@/lib/useNow'
import { useUiState } from '@/lib/uiState'
import { useHideAllStickers } from '@/components/app-shell/StickerStack'
import { hapticTap } from '@/lib/telegram/haptics'
import { giveawayEnd, giveawayPhase, giveawayStart, splitLeft, winChance, type GiveawayPhase, type GiveawayState } from '@/lib/giveaway'
import { tn } from '@/lib/i18n/runtime'

// Розыгрыш «Первый улов 2027» (07.12.2026): чип рядом с монетами в шапке своего профиля, шторка по нажатию и
// бейдж «+1 билет» на экране улова. Стили — new-year.css (раздел «Розыгрыш»). Ничего не начисляет: призы владелец
// выдаёт руками 8 января (GIVEAWAY-2027.md).

// Билет: прямоугольник с полукруглыми вырезами по бокам и пунктиром отрыва.
export function TicketIcon({ size = 14, stroke = 'currentColor' }: { size?: number; stroke?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5z" />
      <path d="M15 5.5v2M15 11v2M15 16.5v2" />
    </svg>
  )
}

const EMPTY: GiveawayState = { eligible: false, myTickets: 0, participants: 0, totalTickets: 0, counts: [], winners: [], amIWinner: false }

// Состояние розыгрыша для своего профиля: данные базы + фаза по часам города.
export function useGiveawayView(city: CityId | undefined, enabled = true) {
  const now = useNow(60_000)
  const { data, isFetched } = useGiveaway(enabled)
  const tz = CITIES[city ?? 'batumi'].timezone
  const state = data ?? EMPTY
  return { state, tz, now, phase: giveawayPhase(now, tz, state.winners.length > 0), ready: isFetched }
}

// ─── Чип ───
const SEEN_KEY = 'ny-giveaway-seen-tickets'

export function GiveawayChipView({
  phase,
  tickets,
  won,
  onClick,
  plus = 0,
}: {
  phase: GiveawayPhase
  tickets: number
  won: boolean
  onClick: () => void
  plus?: number
}) {
  if (phase === 'over') return null
  const isWon = phase === 'results' && won
  return (
    <button
      type="button"
      data-tour="ny-giveaway"
      className={`coin-pill ga-chip tap-scale${isWon ? ' won' : ''}`}
      onClick={onClick}
      aria-label={tn('ny.ga.chipAria')}
    >
      <span className="ga-chip-badge">
        <TicketIcon size={13} stroke="#fff" />
      </span>
      {phase === 'drawing' ? (
        <span className="ga-chip-text">{tn('ny.ga.chipDrawing')}</span>
      ) : isWon ? (
        <span className="ga-chip-text">{tn('ny.ga.chipWon')}</span>
      ) : (
        <span className="ga-chip-num">
          <LiveCoinBalance value={tickets} />
        </span>
      )}
      {plus > 0 && (
        <span key={tickets} className="ga-chip-plus" aria-hidden>
          +{plus}
        </span>
      )}
    </button>
  )
}

// Чип в шапке своего профиля. Билетов стало больше, чем в прошлый раз (улов, вернулся в профиль) — «+1» всплывает
// и число дотикивает до нового.
export function GiveawayChip({ city, onCatch, onOpenCatch }: { city: CityId; onCatch: () => void; onOpenCatch?: (id: number, ids: number[]) => void }) {
  const { state, phase, now, tz, ready } = useGiveawayView(city)
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState<number | null>(null)
  const [plus, setPlus] = useState(0)
  useEffect(() => {
    if (!ready) return
    const seen = Number(window.localStorage.getItem(SEEN_KEY) ?? '0') || 0
    const n = state.myTickets
    window.localStorage.setItem(SEEN_KEY, String(n))
    if (n > seen && phase === 'live') {
      /* eslint-disable react-hooks/set-state-in-effect -- the tick from the last seen count to the new one, after the data arrives */
      setShown(seen)
      const a = requestAnimationFrame(() => {
        setShown(n)
        setPlus(n - seen)
      })
      const b = window.setTimeout(() => setPlus(0), 1400)
      /* eslint-enable react-hooks/set-state-in-effect */
      return () => {
        cancelAnimationFrame(a)
        window.clearTimeout(b)
      }
    }
    setShown(n)
  }, [ready, state.myTickets, phase])
  if (phase === 'over') return null
  return (
    <>
      <GiveawayChipView phase={phase} tickets={shown ?? state.myTickets} won={state.amIWinner} plus={plus} onClick={() => setOpen(true)} />
      {open && (
        <GiveawaySheetLive
          state={state}
          phase={phase}
          now={now}
          tz={tz}
          onClose={() => setOpen(false)}
          onCatch={() => {
            setOpen(false)
            onCatch()
          }}
          onOpenCatch={
            onOpenCatch &&
            ((id, ids) => {
              setOpen(false)
              onOpenCatch(id, ids)
            })
          }
        />
      )}
    </>
  )
}

// Шторка с живыми данными профиля (имя, аватар, надето ли) и кнопкой «Надеть».
function GiveawaySheetLive(props: {
  state: GiveawayState
  phase: GiveawayPhase
  now: number
  tz: string
  onClose: () => void
  onCatch: () => void
  onOpenCatch?: (id: number, ids: number[]) => void
}) {
  const { user } = useAuth()
  const { data: profile } = useProfile(user?.id ?? null)
  const setPreset = useSetHeroBgPreset()
  const equip = useEquipShopItem()
  const worn = splitHeroBg(profile?.heroBg).id === NY_KIT.bg && profile?.equippedFrame === NY_KIT.frame && profile?.equippedNameStyle === NY_KIT.name
  const family = GL_FAMILIES.find((f) => f.id === NY_KIT.family)
  return (
    <GiveawaySheet
      {...props}
      displayName={profile?.displayName ?? tn('common.angler')}
      avatarUrl={profile?.avatarUrl ?? null}
      worn={worn}
      wearing={setPreset.isPending || equip.isPending}
      onWear={() => {
        if (family) setPreset.mutate({ itemId: NY_KIT.bg, preset: glPresetOf(family, splitHeroBg(profile?.heroBg).preset), equip: true })
        equip.mutate({ itemId: NY_KIT.frame })
        equip.mutate({ itemId: NY_KIT.name, category: 'name_style' })
      }}
    />
  )
}

// ─── Шторка ───
function chanceText(state: GiveawayState): string {
  const p = winChance(state.counts, state.myTickets) * 100
  if (p < 1) return tn('ny.ga.chanceLow')
  return tn('ny.ga.chance', { p: Math.round(p) })
}

function openRules() {
  openExternal(`${window.location.origin}/giveaway`)
}

// Таймер ячейками, как на экране «Новый год» (.ny-cd): дни, часы, минуты.
function SheetCountdown({ ms }: { ms: number }) {
  const [d, h, m] = splitLeft(ms)
  const cells: [number, string][] = [
    [d, tn('ny.cdDays', { count: d })],
    [h, tn('ny.cdHours', { count: h })],
    [m, tn('ny.cdMin', { count: m })],
  ]
  return (
    <div className="ga-cd">
      {cells.map(([v, label], i) => (
        <div key={i} className="ga-cd-cell">
          <b>{String(v).padStart(2, '0')}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}

// Карточка-билет: слева корешок (число или значок), справа текст, между ними пунктир отрыва и вырезы.
function TicketCard({ stub, tone = 'blue', children }: { stub: ReactNode; tone?: 'blue' | 'gold' | 'muted'; children: ReactNode }) {
  return (
    <div className={`ga-ticket ${tone}`}>
      <div className="ga-ticket-stub">{stub}</div>
      <div className="ga-ticket-main">{children}</div>
    </div>
  )
}

const STEP_ICONS: ReactNode[] = [
  <svg
    key="fish"
    className="ga-i-fish"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M7 12c2.4-3.4 5.2-5.3 8.5-5.3 2.9 0 5.2 1.9 6.5 5.3-1.3 3.4-3.6 5.3-6.5 5.3-3.3 0-6.1-1.9-8.5-5.3z" />
    <path d="M7 12 2.5 8.5v7z" />
    <circle cx="17.5" cy="11" r="1" fill="currentColor" stroke="none" />
  </svg>,
  <svg
    key="cam"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>,
  <TicketIcon key="ticket" size={18} />,
]

export function GiveawaySheet({
  state,
  phase,
  now,
  tz,
  displayName,
  avatarUrl,
  worn,
  wearing,
  onWear,
  onClose,
  onCatch,
  onOpenCatch,
}: {
  state: GiveawayState
  phase: GiveawayPhase
  now: number
  tz: string
  displayName: string
  avatarUrl: string | null
  worn: boolean
  wearing?: boolean
  onWear?: () => void
  onClose: () => void
  onCatch: () => void
  onOpenCatch?: (id: number, ids: number[]) => void
}) {
  const results = phase === 'results'
  const won = results && state.amIWinner
  const chance = useMemo(() => chanceText(state), [state])
  const salutePreset = useMemo(() => {
    const family = GL_FAMILIES.find((f) => f.id === NY_KIT.family)
    return family ? glPresetOf(family, null) : ''
  }, [])
  const stats = state.participants > 0 && (
    <div className="ga-ticket-stats">
      {tn('ny.ga.participants', { count: state.participants })} · {tn('ny.ga.totalTickets', { count: state.totalTickets })}
    </div>
  )
  const numStub = (n: number) => (
    <>
      <b className={n === 0 ? 'zero' : undefined}>{n}</b>
      <span>{tn('ny.ga.ticketsWord', { count: n })}</span>
    </>
  )

  // Шапка: заголовок и время в одном блоке. До старта и в дни розыгрыша — таймер, потом — плашка состояния.
  let headTime: ReactNode
  if (phase === 'before' || phase === 'live') {
    const ms = phase === 'before' ? giveawayStart(tz) - now : giveawayEnd(tz) - now
    headTime = (
      <>
        <div className="ga-cd-label">{tn(phase === 'before' ? 'ny.ga.cdStart' : 'ny.ga.cdEnd')}</div>
        <SheetCountdown ms={ms} />
      </>
    )
  } else {
    headTime = <div className={`ga-pill${won ? ' gold' : ''}`}>{results ? tn('ny.ga.resultsPill') : tn('ny.ga.drawingTitle')}</div>
  }

  let top: ReactNode
  if (phase === 'before') {
    top = (
      <TicketCard stub={<TicketIcon size={30} stroke="#fff" />}>
        <div className="ga-ticket-title">{tn('ny.ga.firstCatch')}</div>
        <div className="ga-ticket-stats">{tn('ny.ga.resultsDate')}</div>
      </TicketCard>
    )
  } else if (results) {
    // Итоги: три выигравших улова с ником и билетами (нажатие открывает улов, свайпом листаются все три),
    // свой улов подсвечен; ниже короткая статистика розыгрыша. Победителю — ещё его приз и «Надеть».
    const ids = state.winners.map((w) => w.catchId)
    top = (
      <div className={won ? 'ga-won' : 'ga-lost'}>
        {won && <div className="ga-won-burst" aria-hidden />}
        <div className={won ? 'ga-won-title' : 'ga-lost-title'}>{tn(won ? 'ny.ga.wonTitle' : 'ny.ga.lostTitle')}</div>
        <div className={won ? 'ga-won-sub' : 'ga-lost-sub'}>{tn(won ? 'ny.ga.wonSub' : 'ny.ga.lostSub')}</div>
        <div className="ga-section-title">{tn('ny.ga.winnersTitle')}</div>
        <div className="ga-winners">
          {state.winners.map((w) => (
            <button
              key={w.catchId}
              type="button"
              className={`ga-winner tap-scale p${w.place}${w.mine ? ' mine' : ''}`}
              onClick={() => onOpenCatch?.(w.catchId, ids)}
              disabled={!onOpenCatch}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a catch photo thumbnail, same as the feed */}
              <img src={thumbUrl(w.photoUrl, 320)} alt="" loading="lazy" decoding="async" />
              <span className="ga-winner-place">{w.place}</span>
              {w.mine && <span className="ga-winner-you">{tn('ny.ga.you')}</span>}
              <span className="ga-winner-info">
                <b>{w.name}</b>
                <span>{tn('ny.ga.winnerTickets', { count: w.tickets })}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="ga-section-title">{tn('ny.ga.statsTitle')}</div>
        <div className="ga-stats">
          <div className="ga-stat">
            <b>{state.participants}</b>
            <span>{tn('ny.ga.statPlayers', { count: state.participants })}</span>
          </div>
          <div className="ga-stat">
            <b>{state.totalTickets}</b>
            <span>{tn('ny.ga.statTickets', { count: state.totalTickets })}</span>
          </div>
          <div className="ga-stat mine">
            <b>{state.myTickets}</b>
            <span>{tn('ny.ga.statMine', { count: state.myTickets })}</span>
          </div>
        </div>
        {won && (
          <>
            <div className="ga-section-title">{tn('ny.ga.yourPrize')}</div>
            <KitPreview kit={NY_KIT} preset={salutePreset} displayName={displayName} avatarUrl={avatarUrl} />
            {onWear && (
              <button type="button" className="btn-primary ga-wear" disabled={worn || wearing} onClick={onWear}>
                {worn ? tn('ny.ga.worn') : tn('ny.ga.wear')}
              </button>
            )}
          </>
        )}
      </div>
    )
  } else if (state.myTickets === 0) {
    top = (
      <TicketCard tone="muted" stub={numStub(0)}>
        <div className="ga-ticket-title">{tn('ny.ga.zero')}</div>
        {stats}
      </TicketCard>
    )
  } else {
    top = (
      <TicketCard stub={numStub(state.myTickets)}>
        {state.eligible && <div className="ga-ticket-title big">{chance}</div>}
        {stats}
      </TicketCard>
    )
  }

  const showCatch = phase === 'live'
  return createPortal(
    <div className="move-sheet-overlay ga-overlay" onClick={onClose}>
      <div className="move-sheet ga-sheet" role="dialog" aria-label={tn('ny.ga.title')} onClick={(e) => e.stopPropagation()}>
        <div className={`ga-head${won ? ' won' : ''}`}>
          <div className="ga-head-glow" aria-hidden />
          <NewYearSnowfall count={16} />
          <div className="ny-hero-garland ga-garland" aria-hidden>
            {Array.from({ length: 11 }, (_, i) => (
              <i key={i} style={{ '--i': i } as CSSProperties} />
            ))}
          </div>
          <div className="move-sheet-handle ga-handle" />
          <button type="button" className="ga-close tap-scale" onClick={onClose} aria-label={tn('common.close')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <div className="ga-kicker">{tn('ny.ga.kicker')}</div>
          <div className="ga-title">
            <span>{tn('ny.ga.title1')}</span>
            <span className="ga-title-2">{tn('ny.ga.title2')}</span>
          </div>
          {headTime}
          <div className="ga-sub">{tn('ny.ga.sub')}</div>
        </div>
        <div className="move-body ga-body">
          {top}
          {!state.eligible && phase !== 'before' && !results && state.myTickets > 0 && <div className="ga-team">{tn('ny.ga.team')}</div>}
          {!results && (
            <>
              {phase !== 'drawing' && (
                <>
                  <div className="ga-section-title">{tn('ny.ga.howTitle')}</div>
                  <ol className="ga-steps">
                    {(['ny.ga.step1', 'ny.ga.step2', 'ny.ga.step3'] as const).map((k, i) => (
                      <li key={k}>
                        <span className={`ga-step-icon${i === 2 ? ' gold' : ''}`}>{STEP_ICONS[i]}</span>
                        <span className="ga-step-text">{tn(k)}</span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <div className="ga-prizes-card">
                <div className="ny-year-sparkles" aria-hidden>
                  {SPARKS.map((s, i) => (
                    <i key={i} style={{ left: s[0], top: s[1], '--i': i } as CSSProperties} />
                  ))}
                </div>
                <div className="ga-prizes-head">
                  <div className="ga-prizes-title">{tn('ny.ga.prizesTitle')}</div>
                  <div className="ga-prizes-sub">{tn('ny.ga.prizesSub')}</div>
                </div>
                <KitPreview kit={NY_KIT} preset={salutePreset} displayName={displayName} avatarUrl={avatarUrl} />
                <div className="ga-prizes">
                  <span className="ga-prize">{tn('ny.ga.prizeFrame')}</span>
                  <span className="ga-prize">{tn('ny.ga.prizeName')}</span>
                  <span className="ga-prize">{tn('ny.ga.prizeBg')}</span>
                  <span className="ga-prize coins">
                    <CoinIcon size={16} /> {tn('ny.ga.prizeCoins')}
                  </span>
                </div>
                <div className="ga-stars-only">{tn('ny.ga.starsOnly')}</div>
              </div>
            </>
          )}
          {/* Подвал в конце прокрутки, не закреплён (владелец 07.12.2026): как выбирают победителей и правила. */}
          <div className="ga-bottom">
            {!results && <div className="ga-fair">{tn('ny.ga.fair')}</div>}
            <button type="button" className="ga-rules" onClick={openRules}>
              {tn('ny.ga.rules')}
            </button>
          </div>
        </div>
        {showCatch && (
          <div className="move-footer ga-foot">
            <button type="button" className="btn-primary ga-catch" onClick={onCatch}>
              {tn('ny.ga.catchCta')}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

// Искорки на карточке призов (как на «Мой год в RANGE»), позиции постоянные.
const SPARKS: [string, string][] = [
  ['8%', '14%'],
  ['88%', '10%'],
  ['72%', '30%'],
  ['16%', '44%'],
  ['94%', '58%'],
  ['4%', '78%'],
  ['60%', '6%'],
]

// ─── «+1 билет в розыгрыш» на экране улова (1–7 января, только участникам) ───
export function GiveawayCatchBadge() {
  const { user } = useAuth()
  const { data: profile } = useProfile(user?.id ?? null)
  const { state, phase, ready } = useGiveawayView(profile?.city, !!profile)
  if (!ready || phase !== 'live' || !state.eligible) return null
  return (
    <div className="ga-catch-badge">
      <span className="ga-chip-badge">
        <TicketIcon size={13} stroke="#fff" />
      </span>
      {tn('ny.ga.ticketPlus')}
    </div>
  )
}

// ─── Стикер на карте (с 1 января до конца праздника) ───
// В общей пачке стикеров слева над карточками секторов, как «Неделя в городе» и «Мой год». Билеты в дни розыгрыша,
// потом «Итоги скоро» и «Итоги» / «Ты выиграл!». Тап — шторка розыгрыша. Крестик (с подтверждением) и «Скрыть все»
// убирают его насовсем: билеты остаются в профиле, рядом с монетами.
const STICKER_UI_KEY = 'ny_giveaway_sticker_hidden'

export function GiveawayStickerView({
  phase,
  tickets,
  won,
  onOpen,
  onHide,
}: {
  phase: GiveawayPhase
  tickets: number
  won: boolean
  onOpen: () => void
  onHide: () => void
}) {
  const results = phase === 'results'
  return (
    <div className="ga-sticker-wrap" data-sticker>
      <button type="button" className={`ga-sticker${results && won ? ' won' : ''}`} onClick={onOpen} aria-label={tn('ny.ga.chipAria')}>
        <span className="ga-sticker-top">{tn('ny.ga.stickerTop')}</span>
        {results ? (
          <span className="ga-sticker-word">{tn(won ? 'ny.ga.stickerWon' : 'ny.ga.stickerResults')}</span>
        ) : (
          <span className="ga-sticker-num">
            <span className="ga-chip-badge">
              <TicketIcon size={12} stroke="#fff" />
            </span>
            {tickets}
          </span>
        )}
        <span className="ga-sticker-sub">
          {results ? tn('ny.ga.stickerResultsSub') : phase === 'drawing' ? tn('ny.ga.stickerDrawing') : tn('ny.ga.ticketsWord', { count: tickets })}
        </span>
      </button>
      <button type="button" className="recap-sticker-close" aria-label={tn('ny.ga.stickerHide')} onClick={onHide}>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  )
}

export function GiveawaySticker({ onCatch, onOpenCatch }: { onCatch: () => void; onOpenCatch?: (id: number, ids: number[]) => void }) {
  const { user } = useAuth()
  const { data: profile } = useProfile(user?.id ?? null)
  const { state, phase, now, tz, ready } = useGiveawayView(profile?.city, !!profile)
  const ui = useUiState()
  const [hiddenHere, setHiddenHere] = useState(false)
  const [asking, setAsking] = useState(false)
  const [open, setOpen] = useState(false)
  const hide = () => {
    setHiddenHere(true)
    ui.set(STICKER_UI_KEY, true)
  }
  useHideAllStickers(hide)
  const inWindow = phase === 'live' || phase === 'drawing' || phase === 'results'
  if (!user || !ready || !inWindow || hiddenHere || !ui.ready || ui.state?.[STICKER_UI_KEY] === true) return null
  return (
    <>
      <GiveawayStickerView
        phase={phase}
        tickets={state.myTickets}
        won={state.amIWinner}
        onOpen={() => {
          hapticTap()
          setOpen(true)
        }}
        onHide={() => setAsking(true)}
      />
      {open && (
        <GiveawaySheetLive
          state={state}
          phase={phase}
          now={now}
          tz={tz}
          onClose={() => setOpen(false)}
          onCatch={() => {
            setOpen(false)
            onCatch()
          }}
          onOpenCatch={
            onOpenCatch &&
            ((id, ids) => {
              setOpen(false)
              onOpenCatch(id, ids)
            })
          }
        />
      )}
      {asking &&
        createPortal(
          <div className="modal-overlay" onClick={() => setAsking(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-title">{tn('ny.ga.stickerHideTitle')}</div>
              <div className="modal-body" style={{ margin: '6px 0 16px' }}>
                {tn('ny.ga.stickerHideText')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  className="btn-primary"
                  onClick={() => {
                    setAsking(false)
                    hide()
                  }}
                >
                  {tn('ny.ga.stickerHide')}
                </button>
                <button className="btn-secondary" onClick={() => setAsking(false)}>
                  {tn('stickers.cancel')}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

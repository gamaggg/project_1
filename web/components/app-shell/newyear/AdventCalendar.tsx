'use client'

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { CoinIcon } from '@/components/app-shell/CoinIcon'
import { SkinPreview } from '@/components/app-shell/SkinPreview'
import { SHIELD_PATH } from '@/components/app-shell/ShieldsChip'
import type { AdventClaim, AdventDay, AdventState } from '@/lib/supabase/queries/newYear'
import { ADVENT_SHIELD_FALLBACK_COINS, adventDateOfDay, type AdventReward } from '@/lib/newYear'
import { hapticTap } from '@/lib/telegram/haptics'
import { tn } from '@/lib/i18n/runtime'

// Адвент-календарь «До Нового года» (05.12.2026, вместо «12 новогодних дней»): 27 дверец-подарков, по одной на каждую
// дату с 5 по 31 декабря. Что внутри — секрет, пока дверцу не откроешь: закрытая дверца — это упаковка с бантом и числом.
// Открыть можно только сегодняшнюю (по времени города игрока): она светится и покачивается, по нажатию створка
// поворачивается на петлях, внутри видно подарок, потом всплывает окно с наградой и конфетти. Открытые дверцы так и
// стоят распахнутыми, пропущенные — закрыты и в инее. Дверца 31 декабря — большая, в две клетки. Сам календарь только
// рисует: состояние и «открыть» приходят снаружи (NewYearScreen — из базы, отчёт /new-year-preview — тестовые данные).

// Тот же щит, что в игре (фишка запаса щитов на карте): контур SHIELD_PATH и бирюзовый градиент.
function ShieldGlyph({ size = 26 }: { size?: number }) {
  const id = `ny-shield-${useId()}`
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5FD3C0" />
          <stop offset="1" stopColor="#0E8074" />
        </linearGradient>
      </defs>
      <path d={SHIELD_PATH} fill={`url(#${id})`} />
    </svg>
  )
}

export function AdventRewardArt({ reward, color, size = 'door' }: { reward: AdventReward; color: string; size?: 'door' | 'big' }) {
  const big = size === 'big'
  switch (reward.kind) {
    case 'coins':
      return (
        <span className="ny-adv-art ny-adv-coins">
          <CoinIcon size={big ? 56 : 20} />
          <b>{reward.amount}</b>
        </span>
      )
    case 'key':
      return (
        <span className="ny-adv-art">
          {/* Тот же ключ, что в магазине («Пополнить» → ключи), 05.12.2026. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- the shop's own key picture */}
          <img className="ny-adv-key-pic" src="/shop/keys-1.webp?v=2" alt="" width={big ? 96 : 30} height={big ? 96 : 30} draggable={false} />
        </span>
      )
    case 'shield':
      return (
        <span className={`ny-adv-art ny-adv-shield-chip${big ? ' big' : ''}`}>
          <ShieldGlyph size={big ? 50 : 22} />
        </span>
      )
    case 'double_coins':
      return (
        <span className="ny-adv-art ny-adv-x2">
          <b>×2</b>
        </span>
      )
    case 'skin':
      return (
        <span className="ny-adv-art">
          <SkinPreview skinId={reward.itemId} color={color} width={big ? 130 : 46} />
        </span>
      )
  }
}

export function adventRewardLabel(reward: AdventReward): string {
  switch (reward.kind) {
    case 'coins':
      return tn('ny.advCoins', { n: reward.amount })
    case 'key':
      return tn('ny.advKey')
    case 'shield':
      return tn('ny.advShield')
    case 'double_coins':
      return tn('ny.advDouble')
    case 'skin':
      return tn('ny.advSkin')
  }
}

// Что пришло — для окна после открытия дверцы.
export function adventClaimLabel(c: AdventClaim, reward: AdventReward): string {
  if (c.kind === 'shield_coins') return tn('ny.advShieldFull', { n: c.amount || ADVENT_SHIELD_FALLBACK_COINS })
  if (c.kind === 'coins') return tn('ny.advCoins', { n: c.amount })
  return adventRewardLabel(reward)
}

// Что показать внутри открытой дверцы (щит при полном запасе превратился в монеты).
function insideReward(d: AdventDay): AdventReward {
  if (d.got === 'shield_coins') return { kind: 'coins', amount: d.amount || ADVENT_SHIELD_FALLBACK_COINS }
  return d.reward
}

// Шесть упаковок по кругу: соседние дверцы не повторяются.
const WRAPS = 6

function Door({
  d,
  color,
  opening,
  shaking,
  onTap,
  busy,
}: {
  d: AdventDay
  color: string
  opening: boolean
  shaking: boolean
  onTap: () => void
  busy: boolean
}) {
  const last = d.reward.kind === 'skin'
  const open = d.status === 'claimed' || opening
  const date = adventDateOfDay(d.day)
  const aria =
    d.status === 'claimed'
      ? `${tn('ny.advDate', { n: date })}: ${adventRewardLabel(insideReward(d))}`
      : d.status === 'today'
        ? `${tn('ny.advDate', { n: date })}: ${tn('ny.advOpen')}`
        : d.status === 'missed'
          ? `${tn('ny.advDate', { n: date })}: ${tn('ny.advMissed')}`
          : `${tn('ny.advDate', { n: date })}: ${tn('ny.advLocked')}`
  return (
    <button
      type="button"
      className={`ny-door ${d.status} w${d.day % WRAPS}${last ? ' wide' : ''}${open ? ' open' : ''}${opening ? ' opening' : ''}${shaking ? ' shake' : ''}`}
      onClick={onTap}
      disabled={busy && d.status === 'today'}
      aria-label={aria}
    >
      <span className="ny-door-inside" aria-hidden>
        {open ? <AdventRewardArt reward={insideReward(d)} color={color} /> : null}
      </span>
      <span className="ny-door-front" aria-hidden>
        <span className="ny-door-ribbon-v" />
        <span className="ny-door-ribbon-h" />
        <span className="ny-door-bow" />
        <span className="ny-door-label">
          <span className="ny-door-num">{date}</span>
          <span className="ny-door-mon">{last ? tn('ny.advDecLong') : tn('ny.advDec')}</span>
        </span>
        {d.status === 'today' && <span className="ny-door-tag">{tn('ny.advOpen')}</span>}
        {d.status === 'missed' && <span className="ny-door-frost" />}
      </span>
    </button>
  )
}

// Конфетти для окна награды: постоянные позиции, чтобы не считать случайные числа при отрисовке.
const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 37) % 100,
  delay: (i % 7) * 0.06,
  dur: 1.4 + ((i * 13) % 9) / 10,
  rot: (i * 47) % 360,
  color: ['#FFD25E', '#FF3B30', '#38E1A0', '#5AA9FF', '#FFFFFF', '#FF8A65'][i % 6],
  wide: i % 3 === 0,
}))

export function AdventCalendar({
  state,
  color,
  onClaim,
}: {
  state: AdventState
  // Цвет секторов игрока — в нём показан скин 31 декабря.
  color: string
  onClaim: (day: number) => Promise<AdventClaim>
}) {
  const [busy, setBusy] = useState(false)
  const [opening, setOpening] = useState<number | null>(null)
  const [shaking, setShaking] = useState<number | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [opened, setOpened] = useState<{ claim: AdventClaim; reward: AdventReward } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))

  // Автопрокрутка к сегодняшней дверце (05.12.2026): к концу декабря она внизу сетки, листать за ней не нужно.
  // Один раз при открытии экрана и только если дверца не видна целиком; после паузы, чтобы экран успел встать.
  const gridRef = useRef<HTMLDivElement>(null)
  const hasToday = state.days.some((d) => d.status === 'today')
  useEffect(() => {
    if (!hasToday) return
    const id = window.setTimeout(() => {
      const door = gridRef.current?.querySelector<HTMLElement>('.ny-door.today')
      if (!door) return
      const r = door.getBoundingClientRect()
      if (r.top >= 0 && r.bottom <= window.innerHeight - 80) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      door.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
    }, 450)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- только при открытии экрана
  }, [])

  const claimedCount = state.days.filter((d) => d.status === 'claimed').length
  const total = state.days.length

  async function open(d: AdventDay) {
    setBusy(true)
    setError(null)
    setHint(null)
    setOpening(d.day)
    hapticTap()
    try {
      // Створка успевает открыться (0,75 с), потом — окно с наградой.
      const [claim] = await Promise.all([onClaim(d.day), new Promise((r) => later(() => r(null), 750))])
      setOpened({ claim, reward: d.reward })
      setOpening(null)
      setBusy(false)
    } catch {
      setOpening(null)
      setBusy(false)
      setError(tn('ny.advError'))
    }
  }

  function tap(d: AdventDay) {
    if (d.status === 'today') {
      if (!busy) void open(d)
      return
    }
    if (d.status === 'claimed') {
      setHint(`${tn('ny.advDate', { n: adventDateOfDay(d.day) })}: ${adventRewardLabel(insideReward(d))}`)
      return
    }
    setShaking(d.day)
    later(() => setShaking((s) => (s === d.day ? null : s)), 450)
    setHint(d.status === 'missed' ? tn('ny.advMissedHint') : tn('ny.advLockedHint', { n: adventDateOfDay(d.day) }))
  }

  return (
    <section className="ny-adv">
      <span className="ny-adv-lights" aria-hidden>
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ '--i': i } as CSSProperties} />
        ))}
      </span>
      <div className="ny-adv-head">
        <div className="ny-adv-title">{tn('ny.advTitle')}</div>
        <div className="ny-adv-sub">{tn('ny.advSub', { n: claimedCount, total })}</div>
      </div>
      <div className="ny-adv-progress" aria-hidden>
        <i style={{ width: `${total ? (claimedCount / total) * 100 : 0}%` }} />
      </div>
      <div className="ny-adv-grid" ref={gridRef}>
        {state.days.map((d) => (
          <Door key={d.day} d={d} color={color} busy={busy} opening={opening === d.day} shaking={shaking === d.day} onTap={() => tap(d)} />
        ))}
      </div>
      <p className={`ny-adv-hint${hint ? ' on' : ''}`} role="status">
        {hint ?? tn('ny.advNote')}
      </p>
      {error && <p className="ny-adv-error">{error}</p>}
      {/* Окно — в body: у блока календаря contain: paint (против мерцания), и внутри него fixed-окно обрезалось блоком
          и уезжало под нижнее меню (прод, 05.12.2026). */}
      {opened && createPortal(
        <div className="modal-overlay ny-adv-modal-wrap" onClick={() => setOpened(null)}>
          <div className="ny-adv-modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
            <span className="ny-adv-confetti" aria-hidden>
              {CONFETTI.map((c, i) => (
                <i
                  key={i}
                  style={{ left: `${c.x}%`, background: c.color, width: c.wide ? 9 : 6, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, '--rot': `${c.rot}deg` } as CSSProperties}
                />
              ))}
            </span>
            <div className="ny-adv-modal-day">{tn('ny.advDateLong', { n: adventDateOfDay(opened.claim.day) })}</div>
            <div className="ny-adv-modal-art">
              <span className="ny-adv-rays" aria-hidden />
              {opened.claim.kind === 'shield_coins' ? (
                <AdventRewardArt reward={{ kind: 'coins', amount: opened.claim.amount || ADVENT_SHIELD_FALLBACK_COINS }} color={color} size="big" />
              ) : (
                <AdventRewardArt reward={opened.reward} color={color} size="big" />
              )}
            </div>
            <div className="ny-adv-modal-title">{adventClaimLabel(opened.claim, opened.reward)}</div>
            {opened.reward.kind === 'skin' && <div className="ny-adv-modal-sub">{tn('ny.advSkinSub')}</div>}
            {opened.reward.kind === 'double_coins' && <div className="ny-adv-modal-sub">{tn('ny.advDoubleSub')}</div>}
            {opened.reward.kind === 'key' && <div className="ny-adv-modal-sub">{tn('ny.advKeySub')}</div>}
            {opened.reward.kind !== 'skin' && <div className="ny-adv-modal-next">{tn('ny.advComeBack')}</div>}
            <button className="btn-primary" onClick={() => setOpened(null)}>
              {tn('ny.advThanks')}
            </button>
          </div>
        </div>,
        document.body,
      )}
    </section>
  )
}

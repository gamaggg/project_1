'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { BackButton } from '@/components/app-shell/BackButton'
import { HexLoader } from '@/components/app-shell/HexLoader'
import { BattleSwitch, type BattleMode } from '@/components/voyage/BattleSwitch'
import { WorldVoyage } from '@/components/voyage/WorldVoyage'
import { VoyageStory, type MonthStory } from '@/components/voyage/VoyageStory'
import { tn } from '@/lib/i18n/runtime'
import { useWorldVoyage } from '@/lib/supabase/queries/voyage'
import { groupOf, rankClans } from '@/lib/voyage/rules'

// Кругосветка в настоящей «Битве кланов» (18.12.2026): тёмный слой поверх экрана недели, раскрывается кругом от
// кнопки переключателя и сворачивается к кнопке «Неделя». Живёт в .screens (портал), а не в прокручиваемом экране,
// чтобы стоять на месте. Свою шапку (назад, «Битва кланов», переключатель) рисует сам — над глобусом.
// «История месяца»: один раз после итогов месяца, если клан был в Кругосветке (отметка в этом браузере).

const DURATION = 800
const STORY_SEEN = (month: string) => `range:voyage-story:${month}`

export function VoyageLayer({
  open,
  origin,
  onWeek,
  onBack,
  onFindClan,
  onClosed,
}: {
  open: boolean // выбран «Кругосветка»
  origin: DOMRect | null // кнопка «Кругосветка» на экране недели — центр круга при открытии
  onWeek: () => void
  onBack: () => void
  onFindClan: () => void
  onClosed: () => void // круг свернулся — слой можно убрать
}) {
  const { data, isLoading, isError } = useWorldVoyage(true)
  const shell = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLElement>(null)
  const weekBtn = useRef<HTMLButtonElement>(null)
  const [headH, setHeadH] = useState(100)
  const [clip, setClip] = useState<string | null>(null)
  const [host, setHost] = useState<Element | null>(null)
  const [story, setStory] = useState<MonthStory | null>(null)

  // Слой — в .screens: стоит поверх экрана недели, не прокручивается вместе с ним.
  useLayoutEffect(() => {
    setHost(document.querySelector('.screens'))
  }, [])

  useLayoutEffect(() => {
    const el = head.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeadH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [host])

  const circle = (b: DOMRect | null, opened: boolean) => {
    const s = shell.current?.getBoundingClientRect()
    if (!s) return null
    const x = b ? b.left + b.width / 2 - s.left : s.width * 0.75
    const y = b ? b.top + b.height / 2 - s.top : 60
    const r = Math.hypot(Math.max(x, s.width - x), Math.max(y, s.height - y))
    return `circle(${opened ? r : 0}px at ${x}px ${y}px)`
  }
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Открытие: круг от кнопки «Кругосветка» на весь экран; закрытие: круг сворачивается к кнопке «Неделя».
  useLayoutEffect(() => {
    if (!host) return
    if (calm()) {
      setClip(null)
      if (!open) onClosed()
      return
    }
    if (open) {
      setClip(circle(origin, false))
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setClip(circle(origin, true))))
      return () => cancelAnimationFrame(id)
    }
    const b = weekBtn.current?.getBoundingClientRect() ?? null
    setClip(circle(b, true))
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setClip(circle(b, false))))
    const t = window.setTimeout(onClosed, DURATION)
    return () => {
      cancelAnimationFrame(id)
      window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, host])

  // Пока открыта Кругосветка, нижнего меню нет: это экран-карта, выход по «Назад» (владелец, 18.12.2026).
  useEffect(() => {
    document.documentElement.classList.toggle('on-voyage', open)
    return () => document.documentElement.classList.remove('on-voyage')
  }, [open])

  // «История месяца»: итоги прошлого месяца своего клана, один раз.
  useEffect(() => {
    if (!data?.last || !data.myClanId) return
    const row = data.last.clans.find((v) => v.clanId === data.myClanId)
    const cur = data.clans.find((c) => c.id === data.myClanId)
    if (!row || !cur || row.km <= 0) return
    try {
      if (localStorage.getItem(STORY_SEEN(data.last.monthKey))) return
    } catch {
      return
    }
    const ranked = rankClans(data.clans).find((c) => c.id === data.myClanId)
    if (!ranked) return
    const group = row.group ? groupOf(row.group) : ranked.group
    const t = window.setTimeout(
      () =>
        setStory({
          month: data.last!.month,
          overtook: [],
          clan: { ...ranked, monthKm: row.km, totalKm: cur.totalKm - cur.monthKm, worldPlace: row.worldPlace, groupPlace: row.groupPlace, group, prize: row.trophies },
        }),
      DURATION + 2600,
    )
    return () => window.clearTimeout(t)
  }, [data])
  const closeStory = () => {
    try {
      if (data?.last) localStorage.setItem(STORY_SEEN(data.last.monthKey), '1')
    } catch {}
    setStory(null)
  }

  const voyage = useMemo(() => (data ? { month: data.month, daysLeft: data.daysLeft, clans: data.clans, myClanId: data.myClanId } : null), [data])

  if (!host) return null
  return createPortal(
    <div ref={shell} className="bt-shell world bt-live" style={{ '--bt-dur': `${DURATION}ms`, '--bt-head': `${headH}px` } as CSSProperties}>
      <div className="bt-globe" style={clip ? { clipPath: clip } : undefined}>
        <div className="bt-globe-top" />
        {voyage ? (
          <WorldVoyage data={voyage} embedded topInset={headH} onFindClan={onFindClan} />
        ) : (
          <div className="vy-loading">{isLoading ? <HexLoader size={0.55} /> : isError ? tn('voyage.failed') : null}</div>
        )}
        <header ref={head} className="bt-head">
          <div className="header-row">
            <BackButton onClick={onBack} registerNative={false} />
            <div className="bt-title">{tn('race.title')}</div>
            <div style={{ width: 36 }} />
          </div>
          <BattleSwitch mode={open ? 'world' : 'week'} onChange={(m: BattleMode) => m === 'week' && onWeek()} refs={[weekBtn]} />
        </header>
        {story && <VoyageStory story={story} onClose={closeStory} />}
      </div>
    </div>,
    host,
  )
}

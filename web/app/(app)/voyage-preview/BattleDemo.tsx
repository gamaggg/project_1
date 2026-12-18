'use client'

import { ProfileMedalsDemo } from './ProfileMedalsDemo'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { RaceRiver } from '@/components/app-shell/ClanRace'
import { FramedCrest } from '@/components/clan2/ClanItems'
import { WorldVoyage, type PathStyle, type VoyageData } from '@/components/voyage/WorldVoyage'
import type { ClanRaceEntry } from '@/lib/data/types'
import { VoyageStory } from '@/components/voyage/VoyageStory'
import { rankClans } from '@/lib/voyage/rules'
import { RAW, SPAN_LABEL, clans, type DemoSpan } from './demoData'

// Экран «Битва кланов» (демо, черновик 17.12.2026): общая шапка с переключателем «Неделя | Кругосветка»
// стоит на месте, под ней меняется содержимое. «Кругосветка» раскрывается кругом от кнопки переключателя
// (неделя чуть уходит в глубину), «Неделя» — круг сворачивается обратно к своей кнопке.
// Неделя — Москва, метры недели 07.12; Кругосветка — настоящие кланы и метры 09.11–20.12.

type Mode = 'week' | 'world'

const week: ClanRaceEntry[] = [
  { id: 36, name: 'Fish-hook', crest: { shape: 'hex', symbol: 'hook', primary: '#6B8E23', secondary: '#FC5200' }, meters: 530, finish: 1000, finishedAt: null, members: 5, rank: 1 },
  { id: 35, name: 'MFC', crest: { shape: 'shield', symbol: 'crossed_rods', primary: '#1D6FC9', secondary: '#FFFFFF' }, meters: 280, finish: 1000, finishedAt: null, members: 19, rank: 2 },
  { id: 39, name: '9-АЯ РОТА', crest: { shape: 'shield', symbol: 'crossed_rods', primary: '#2B2D33', secondary: '#FC5200' }, meters: 120, finish: 1000, finishedAt: null, members: 2, rank: 3 },
  { id: 40, name: '292CREW', crest: { shape: 'hex', symbol: 'lighthouse', primary: '#E5322D', secondary: '#FFFFFF' }, meters: 0, finish: 1000, finishedAt: null, members: 4, rank: 4 },
]
const buoys = [
  { meters: 300, coins: 100 },
  { meters: 600, coins: 100 },
  { meters: 1000, coins: 150 },
]
const frames: Record<number, string> = { 36: 'frame_silver', 35: 'frame_bronze' }
const DURATION = 800

export function BattleDemo({ initial, demo = false }: { initial: Mode; demo?: boolean }) {
  const [mode, setMode] = useState<Mode>(initial)
  // Глобус смонтирован, пока открыт или пока круг ещё сворачивается.
  const [globe, setGlobe] = useState(initial === 'world')
  const [clip, setClip] = useState<string | null>(null)
  const [headH, setHeadH] = useState(100)
  const shell = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLElement>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  const [me, setMe] = useState<number>(36)
  const [span, setSpan] = useState<DemoSpan>('launch')
  const [light, setLight] = useState<'night' | 'dusk' | 'day'>('night')
  const [run, setRun] = useState(0)
  const [pathStyle, setPathStyle] = useState<PathStyle>('line')
  // «История месяца»: итог декабря (все шесть недель, месяц — три последние) для выбранного клана.
  const [story, setStory] = useState(false)
  const [medals, setMedals] = useState(false)
  const storyData = useMemo(() => {
    const ranked = rankClans(clans('now'))
    const c = ranked.find((x) => x.id === me)!
    // Обогнали — кто был впереди по пройденному пути в начале месяца, а к концу оказался позади.
    const overtook = ranked.filter((o) => o.id !== c.id && o.totalKm - o.monthKm > c.totalKm - c.monthKm && o.totalKm < c.totalKm).map((o) => o.name)
    return { clan: c, month: 11, overtook }
  }, [me])
  const data: VoyageData = useMemo(() => ({ month: SPAN_LABEL[span].month, daysLeft: SPAN_LABEL[span].daysLeft, clans: clans(span), myClanId: me }), [me, span])

  useLayoutEffect(() => {
    const el = head.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeadH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Центр кнопки переключателя и радиус, которым круг закрывает весь экран.
  const circle = (i: number, open: boolean) => {
    const s = shell.current!.getBoundingClientRect()
    const b = tabs.current[i]!.getBoundingClientRect()
    const x = b.left + b.width / 2 - s.left
    const y = b.top + b.height / 2 - s.top
    const r = Math.hypot(Math.max(x, s.width - x), Math.max(y, s.height - y))
    return `circle(${open ? r : 0}px at ${x}px ${y}px)`
  }

  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const go = (next: Mode) => {
    if (next === mode) return
    setMode(next)
    if (reduce()) {
      setClip(null)
      setGlobe(next === 'world')
      return
    }
    if (next === 'world') {
      setClip(circle(1, false))
      setGlobe(true)
      requestAnimationFrame(() => requestAnimationFrame(() => setClip(circle(1, true))))
    } else {
      setClip(circle(0, true))
      requestAnimationFrame(() => requestAnimationFrame(() => setClip(circle(0, false))))
    }
  }

  // Конец сворачивания: убрать глобус (при следующем открытии он снова приблизится к клану).
  useEffect(() => {
    if (mode !== 'week' || !globe) return
    const t = setTimeout(() => setGlobe(false), reduce() ? 0 : DURATION)
    return () => clearTimeout(t)
  }, [mode, globe])

  return (
    <div className="vy-phone-stage">
      <style>{'nextjs-portal{display:none!important}'}</style>
      <div className="vy-phone">
        <div ref={shell} className={`bt-shell ${mode}`} style={{ '--bt-dur': `${DURATION}ms`, '--bt-head': `${headH}px` } as CSSProperties}>
          <div className="bt-week" aria-hidden={mode === 'world'}>
            <div className="bt-week-top" />
            <div className="screen-inner race-screen">
              <div className="race-card race-hero">
                <div className="race-card-head">
                  <div>
                    <div className="race-kicker">Эта неделя</div>
                    <div className="race-hero-title">Fish-hook впереди</div>
                  </div>
                </div>
                <p className="race-hero-sub">Плывёт весь клан: каждый улов двигает лодку.</p>
                <RaceRiver clans={week} highlightId={36} far={{ buoys }} />
              </div>
              <div className="clan-card" style={{ marginTop: 16 }}>
                <div className="clan-card-title">Таблица битвы кланов</div>
                {week.map((c) => (
                  <div key={c.id} className={`race-standing${c.id === 36 ? ' mine' : ''}`}>
                    <span className="clan-list-rank">{c.rank}</span>
                    <FramedCrest crest={c.crest} frame={frames[c.id]} size={34} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="clan-list-name">{c.name}</span>
                    </span>
                    <span className="race-standing-meters">
                      <b>{c.meters} м</b>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {globe && (
            <div className="bt-globe" style={clip ? { clipPath: clip } : undefined} aria-hidden={mode === 'week'}>
              <div className="bt-globe-top" />
              <WorldVoyage key={`${me}-${span}-${light}-${run}-${pathStyle}`} data={data} lightPreset={light} embedded topInset={headH} pathStyle={pathStyle} />
            </div>
          )}

          <header ref={head} className="bt-head">
            <div className="header-row">
              <span style={{ width: 36 }} />
              <div className="bt-title">Битва кланов</div>
              <div style={{ width: 36 }} />
            </div>
            <div className="bt-switch" role="tablist" aria-label="Битва кланов">
              <span className="bt-switch-pill" aria-hidden />
              {(['week', 'world'] as Mode[]).map((m, i) => (
                <button key={m} ref={(el) => void (tabs.current[i] = el)} type="button" role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => go(m)}>
                  {m === 'week' ? (
                    'Неделя'
                  ) : (
                    <>
                      <svg className="bt-globe-ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                      </svg>
                      Кругосветка
                    </>
                  )}
                </button>
              ))}
            </div>
          </header>
        </div>
      </div>

      {story && <VoyageStory key={me} story={storyData} onClose={() => setStory(false)} />}
      {medals && <ProfileMedalsDemo onClose={() => setMedals(false)} />}
      {demo && (
        <details className="vy-demo">
          <summary>Демо</summary>
          <select value={me} onChange={(e) => setMe(Number(e.target.value))} aria-label="Мой клан">
            {RAW.map((c) => (
              <option key={c.id} value={c.id}>
                Я в «{c.name}»
              </option>
            ))}
          </select>
          <select value={span} onChange={(e) => setSpan(e.target.value as DemoSpan)} aria-label="Время">
            <option value="launch">День запуска</option>
            <option value="week1">Через неделю</option>
            <option value="now">Через 6 недель</option>
            <option value="year">Через год</option>
          </select>
          <select value={pathStyle} onChange={(e) => setPathStyle(e.target.value as PathStyle)} aria-label="Вид пути">
            <option value="line">Путь: прямые линии</option>
            <option value="dots">Путь: пунктир</option>
          </select>
          <select value={light} onChange={(e) => setLight(e.target.value as 'night' | 'dusk' | 'day')} aria-label="Свет">
            <option value="night">Ночь</option>
            <option value="dusk">Закат</option>
            <option value="day">День</option>
          </select>
          <button type="button" onClick={() => setRun((r) => r + 1)}>
            ▶ Ещё раз
          </button>
          <button type="button" onClick={() => setStory(true)}>
            История месяца
          </button>
          <button type="button" onClick={() => setMedals(true)}>
            Медали в профиле
          </button>
          <p>Настоящие кланы и метры битвы 09.11–20.12.</p>
        </details>
      )}
    </div>
  )
}

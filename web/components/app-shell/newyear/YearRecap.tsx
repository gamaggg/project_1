'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { CoinIcon } from '@/components/app-shell/CoinIcon'
import { FishDrawing } from '@/components/app-shell/FishDrawing'
import { NewYearSnowfall } from '@/components/app-shell/newyear/NewYearLoading'
import { StoryBg, type StoryBgVariant } from '@/components/app-shell/newyear/StoryBg'
import type { YearRecap } from '@/lib/supabase/queries/newYear'
import { CITIES } from '@/lib/data/city'
import { localSpeciesName } from '@/lib/data/species'
import { thumbUrl } from '@/lib/supabase/imageUrl'
import { downloadImage, shareImageToStory } from '@/lib/story'
import { currentLocale, tn } from '@/lib/i18n/runtime'
import type { Lang, TKey } from '@/lib/i18n/core'
import { nameInitials } from '@/lib/initials'
import { nyWishIsNew } from '@/lib/newYear'

// «Мой год в RANGE» (Новый год, 04.12.2026; 05.12 — больше слайдов, как итоги года у музыкальных сервисов): итоги
// 2026 года игрока историей. Полоски сверху, нажатие справа — дальше, слева — назад, удержание — пауза. Цифры
// «набегают» с нуля, у каждого слайда свой цвет и плывущие пятна света. Слайды: заставка → уловы → первый улов →
// месяцы → виды → улов года → лайки → сектора → место в городе → рыбацкий характер → сводная карточка (её же сервер
// рисует картинкой 1080×1920 для истории, app/api/year-story/[userId]). Слайд без данных пропускается.

type SlideId = 'intro' | 'catches' | 'first' | 'months' | 'species' | 'best' | 'likes' | 'sectors' | 'rank' | 'persona' | 'final'
const SLIDE_MS = 8000

// Живой фон каждого слайда (StoryBg): мотив и цвета. Шестиугольники — только у видов рыбы и секторов.
const SCENE: Record<SlideId, [StoryBgVariant, string, string]> = {
  intro: ['rays', '#B0127A', '#FF7AD9'],
  catches: ['ripples', '#E85A00', '#FFB37A'],
  first: ['arcs', '#1557D6', '#8EC2FF'],
  months: ['waves', '#6A2BD9', '#C9A8FF'],
  species: ['tunnel', '#E3122B', '#FF9AA6'],
  best: ['spot', '#0A8C7A', '#7FFFE0'],
  likes: ['bubbles', '#E0156B', '#FF9CC6'],
  sectors: ['honey', '#D9361C', '#FFC07A'],
  rank: ['stripes', '#3B2BD9', '#9FA8FF'],
  persona: ['aurora', '#0E9A4C', '#9DFFC9'],
  final: ['rays', '#C8211A', '#FFD25E'],
}

function slidesOf(d: YearRecap): SlideId[] {
  const out: SlideId[] = ['intro']
  if (d.catches > 0) out.push('catches')
  if (d.firstCatchAt) out.push('first')
  if (d.catches > 0) out.push('months')
  if (d.topSpecies.length > 0) out.push('species')
  if (d.best) out.push('best')
  if (d.likes > 0) out.push('likes')
  if (d.sectorsTaken > 0 || d.sectorsHeld > 0) out.push('sectors')
  if (d.rankInCity) out.push('rank')
  out.push('persona', 'final')
  return out
}

// Рыбацкий характер: первое подходящее по порядку.
type Persona = 'conqueror' | 'collector' | 'star' | 'machine' | 'regular' | 'rookie'
export function personaOf(d: YearRecap): Persona {
  if (d.sectorsTaken >= 20 || d.sectorsHeld >= 5) return 'conqueror'
  if (d.species >= 10) return 'collector'
  if (d.likes >= 100) return 'star'
  if (d.catches >= 100) return 'machine'
  if (d.days >= 30) return 'regular'
  return 'rookie'
}
// Значки характеров — свои линии, а не символы шрифта (на разных телефонах те рисуются по-разному).
const PERSONA_PATH: Record<Persona, string> = {
  conqueror: 'M6 21V4M6 4h11l-2.5 4L17 12H6',
  collector: 'M12 3l7 6-7 12L5 9zM5 9h14M9.5 9L12 21l2.5-12',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z',
  machine: 'M13 2.5L5 13.5h6l-1 8 8-11h-6z',
  regular: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  rookie: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8.5l1.2 2.3 2.3 1.2-2.3 1.2L12 15.5l-1.2-2.3L8.5 12l2.3-1.2z',
}

// Сдвиг, чтобы значок стоял по центру круга на глаз: середина между рамкой значка и «центром тяжести» линий
// (у флажка полотнище тянет вверх-вправо, у молнии рамка смещена влево). Посчитано 05.12.2026.
const PERSONA_SHIFT: Record<Persona, string> = {
  conqueror: 'translate(1.1 0.9)',
  collector: 'translate(0 0.25)',
  star: 'translate(0 0)',
  machine: 'translate(0.5 0)',
  regular: 'translate(0 0)',
  rookie: 'translate(0 0)',
}

// Число «набегает» с нуля, когда слайд появляется.
function CountUp({ value, ms = 1300 }: { value: number; ms?: number }) {
  const [still] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [n, setN] = useState(still ? value : 0)
  useEffect(() => {
    if (still) return
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / ms)
      setN(Math.round(value * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, ms, still])
  return <>{(still ? value : n).toLocaleString(currentLocale())}</>
}

const dayMs = 86_400_000

const MONTHS = () => Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, i, 15)).toLocaleDateString(currentLocale(), { month: 'short' }).replace('.', ''))
const monthLong = (i: number) => new Date(Date.UTC(2026, i, 15)).toLocaleDateString(currentLocale(), { month: 'long' })

function Avatar({ d, size }: { d: YearRecap; size: number }) {
  return (
    <span className="ny-yr-avatar" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Supabase thumbnail URL, same as the profile avatar */}
      {d.avatarUrl ? <img src={thumbUrl(d.avatarUrl, 192)} alt="" /> : nameInitials(d.name ?? tn('common.angler'), 2)}
    </span>
  )
}

function Slide({ id, d }: { id: SlideId; d: YearRecap }) {
  const name = d.name ?? tn('common.angler')
  switch (id) {
    case 'intro':
      return (
        <div className="ny-yr-slide ny-yr-intro">
          <div className="ny-yr-kicker">{tn('ny.yrKicker')}</div>
          <div className="ny-yr-year" aria-hidden>
            {'2026'.split('').map((ch, i) => (
              <span key={i} style={{ animationDelay: `${0.15 + i * 0.12}s` }}>
                {ch}
              </span>
            ))}
          </div>
          <Avatar d={d} size={84} />
          <div className="ny-yr-name">{name}</div>
          <div className="ny-yr-line">{tn('ny.yrIntroLine')}</div>
          <div className="ny-yr-tap">{tn('ny.yrIntroTap')}</div>
        </div>
      )
    case 'catches':
      return (
        <div className="ny-yr-slide">
          <div className="ny-yr-kicker">{tn('ny.yrCatchesKicker')}</div>
          <div className="ny-yr-huge">
            <CountUp value={d.catches} />
          </div>
          <div className="ny-yr-caption">{tn('ny.yrCatches', { count: d.catches })}</div>
          <div className="ny-yr-line">{d.days > 0 ? tn('ny.yrDays', { count: d.days }) : tn('ny.yrNoCatches')}</div>
          {d.days > 0 && <div className="ny-yr-chip">{tn('ny.yrPerDay', { n: (d.catches / d.days).toLocaleString(currentLocale(), { maximumFractionDigits: 1 }) })}</div>}
        </div>
      )
    case 'first': {
      const at = new Date(d.firstCatchAt!)
      const since = Math.max(0, Math.floor((Date.UTC(2026, 11, 31) - at.getTime()) / dayMs))
      return (
        <div className="ny-yr-slide">
          <div className="ny-yr-kicker">{tn('ny.yrFirstKicker')}</div>
          <div className="ny-yr-cal" aria-hidden>
            <span className="ny-yr-cal-m">{at.toLocaleDateString(currentLocale(), { month: 'long' })}</span>
            <span className="ny-yr-cal-d">{at.getDate()}</span>
          </div>
          <div className="ny-yr-title">{tn('ny.yrFirstTitle')}</div>
          <div className="ny-yr-line">{tn('ny.yrFirstSince', { n: since })}</div>
        </div>
      )
    }
    case 'months': {
      const max = Math.max(1, ...d.months)
      const best = d.months.indexOf(Math.max(...d.months))
      const names = MONTHS()
      return (
        <div className="ny-yr-slide">
          <div className="ny-yr-kicker">{tn('ny.yrMonthsKicker')}</div>
          <div className="ny-yr-title">{tn('ny.yrBestMonth', { month: monthLong(best) })}</div>
          <div className="ny-yr-bars" aria-hidden>
            {d.months.map((n, i) => (
              <div key={i} className={`ny-yr-bar${i === best ? ' best' : ''}`}>
                <span className="ny-yr-bar-n">{n || ''}</span>
                <span className="ny-yr-bar-fill" style={{ '--h': `${Math.max(3, (n / max) * 100)}%`, animationDelay: `${i * 50}ms` } as CSSProperties} />
                <span className="ny-yr-bar-m">{names[i]}</span>
              </div>
            ))}
          </div>
          <div className="ny-yr-line">{tn('ny.yrMonthsLine', { count: d.months[best] })}</div>
        </div>
      )
    }
    // Пробный слайд в новом стиле (05.12.2026, на согласование): крупный жирный шрифт, мягкие размытые арки на фоне,
    // строки всплывают по очереди из размытия. Если владелец одобрит — так же переделать остальные слайды.
    case 'species':
      return (
        <div className="ny-yr-slide ny-v2">
          <div className="ny-v2-lead">{tn('ny.yrSpeciesTop')}</div>
          <div className="ny-v2-list">
            {d.topSpecies.slice(0, 5).map((s, i) => (
              <div key={s.key} className="ny-v2-row" style={{ '--i': i } as CSSProperties}>
                <span className="ny-v2-place">{i + 1}.</span>
                <span className="ny-v2-tile">
                  <FishDrawing speciesKey={s.key} className="ny-v2-fish" />
                </span>
                <span className="ny-v2-text">
                  <b>{localSpeciesName(s.name, s.key)}</b>
                  <span>{tn('ny.yrSpeciesRow', { count: s.count })}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="ny-v2-total">
            <CountUp value={d.species} ms={900} /> {tn('ny.yrSpecies', { count: d.species })}
          </div>
        </div>
      )
    case 'best': {
      const b = d.best!
      return (
        <div className="ny-yr-slide ny-yr-best">
          <div className="ny-yr-kicker">{tn('ny.yrBestKicker')}</div>
          {b.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Supabase photo URL, as in the catch card
            <img className="ny-yr-photo" src={thumbUrl(b.photoUrl, 720)} alt="" />
          ) : (
            <FishDrawing speciesKey={b.species} className="ny-yr-best-fish" hd />
          )}
          <div className="ny-yr-title">{localSpeciesName(b.name, b.species)}</div>
          <div className="ny-yr-line">
            {[b.lengthCm ? tn('ny.yrCm', { n: b.lengthCm }) : null, b.weightKg ? tn('ny.yrKg', { n: b.weightKg.toLocaleString(currentLocale()) }) : null, new Date(b.caughtAt).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'long' })]
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
      )
    }
    case 'likes':
      return (
        <div className="ny-yr-slide">
          <span className="ny-yr-hearts" aria-hidden>
            {Array.from({ length: 12 }, (_, i) => (
              <i key={i} style={{ left: `${(i * 29) % 92}%`, animationDelay: `${(i % 6) * 0.45}s`, fontSize: 14 + ((i * 7) % 16) } as CSSProperties}>
                ♥
              </i>
            ))}
          </span>
          <div className="ny-yr-kicker">{tn('ny.yrLikesKicker')}</div>
          <div className="ny-yr-huge">
            <CountUp value={d.likes} />
          </div>
          <div className="ny-yr-caption">{tn('ny.yrLikes', { count: d.likes })}</div>
          <div className="ny-yr-line">{tn('ny.yrLikesLine')}</div>
        </div>
      )
    case 'rank':
      return (
        <div className="ny-yr-slide">
          <div className="ny-yr-kicker">{tn('ny.yrRankKicker')}</div>
          <div className="ny-yr-rank">
            <span>#</span>
            <CountUp value={d.rankInCity!} ms={900} />
          </div>
          <div className="ny-yr-title">{tn('ny.yrRankTitle', { city: CITIES[d.city]?.name ?? '' })}</div>
          <div className="ny-yr-line">{tn('ny.yrRankLine', { total: d.playersInCity })}</div>
        </div>
      )
    case 'persona': {
      const p = personaOf(d)
      return (
        <div className="ny-yr-slide ny-yr-persona">
          <div className="ny-yr-kicker">{tn('ny.yrPersonaKicker')}</div>
          <div className="ny-yr-persona-badge" aria-hidden>
            <span>
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={PERSONA_PATH[p]} transform={PERSONA_SHIFT[p]} />
              </svg>
            </span>
          </div>
          <div className="ny-yr-persona-name">{tn(`ny.yrP_${p}` as TKey)}</div>
          <div className="ny-yr-line">{tn(`ny.yrP_${p}_line` as TKey)}</div>
        </div>
      )
    }
    case 'sectors':
      return (
        <div className="ny-yr-slide">
          <div className="ny-yr-kicker">{tn('ny.yrSectorsKicker')}</div>
          <div className="ny-yr-pair">
            <div>
              <div className="ny-yr-big">
                <CountUp value={d.sectorsTaken} />
              </div>
              <div className="ny-yr-caption">{tn('ny.yrTaken')}</div>
            </div>
            <div>
              <div className="ny-yr-big">
                <CountUp value={d.sectorsHeld} ms={900} />
              </div>
              <div className="ny-yr-caption">{tn('ny.yrHeld')}</div>
            </div>
          </div>
          {d.favSector && (
            <div className="ny-yr-fav">
              <span className="ny-yr-fav-hex hex-aspect hex-shape" aria-hidden />
              <span>{tn('ny.yrFav', { id: d.favSector.territoryId, count: d.favSector.catches })}</span>
            </div>
          )}
        </div>
      )
    case 'final':
      return <YearCard d={d} />
  }
}

// Сводная карточка — последний слайд; та же раскладка у картинки для истории.
export function YearCard({ d }: { d: YearRecap }) {
  const name = d.name ?? tn('common.angler')
  return (
    <div className="ny-yr-slide ny-yr-final">
      <div className="ny-yr-kicker">{tn('ny.yrFinalKicker')}</div>
      <Avatar d={d} size={84} />
      <div className="ny-yr-name">{name}</div>
      <div className="ny-yr-grid">
        <div>
          <b>{d.catches}</b>
          <span>{tn('ny.yrStatCatches')}</span>
        </div>
        <div>
          <b>{d.species}</b>
          <span>{tn('ny.yrStatSpecies')}</span>
        </div>
        <div>
          <b>{d.sectorsTaken}</b>
          <span>{tn('ny.yrStatSectors')}</span>
        </div>
        <div>
          <b className="ny-yr-coins">
            {d.coinsEarned.toLocaleString(currentLocale())} <CoinIcon size={20} />
          </b>
          <span>{tn('ny.yrStatCoins')}</span>
        </div>
      </div>
      {d.topSpecies[0] && <div className="ny-yr-line">{tn('ny.yrFavFish', { name: localSpeciesName(d.topSpecies[0].name, d.topSpecies[0].key) })}</div>}
      {d.clan && <div className="ny-yr-line">{tn('ny.yrClan', { name: d.clan.name })}</div>}
      <div className="ny-yr-wish">{tn(nyWishIsNew() ? 'ny.yrWish' : 'ny.yrWishSoon')}</div>
    </div>
  )
}

export function YearRecapPlayer({
  data,
  userId,
  lang,
  onClose,
}: {
  data: YearRecap
  // Для картинки истории (app/api/year-story/<userId>); в отчёте без него кнопки ведут себя как в браузере.
  userId: string | null
  lang: Lang
  onClose: () => void
}) {
  const slides = slidesOf(data)
  const [index, setIndex] = useState(0)
  const [sharing, setSharing] = useState(false)
  const barRef = useRef<HTMLElement>(null)
  const paused = useRef(false)
  const elapsed = useRef(0)
  const pressAt = useRef(0)
  const indexRef = useRef(0)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])
  const step = useCallback(
    (delta: number) => {
      const next = Math.max(0, indexRef.current + delta)
      if (next >= slides.length) {
        closeRef.current()
        return
      }
      indexRef.current = next
      elapsed.current = 0
      setIndex(next)
    },
    [slides.length],
  )

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = now - last
      last = now
      if (!paused.current && !sharing) {
        elapsed.current += dt
        const p = Math.min(1, elapsed.current / SLIDE_MS)
        if (barRef.current) barRef.current.style.transform = `scaleX(${p})`
        if (p >= 1 && indexRef.current < slides.length - 1) {
          step(1)
          return
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [index, slides.length, step, sharing])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step])

  const imageUrl = () => `${window.location.origin}/api/year-story/${userId}?lang=${lang}&w=${nyWishIsNew() ? 'new' : 'soon'}&v=${data.catches}-${data.sectorsTaken}`
  async function share() {
    if (!userId) return
    setSharing(true)
    await shareImageToStory(imageUrl(), tn('ny.yrShareCaption'), `${window.location.origin}${window.location.pathname}?year=1`, 'range-2026.png')
    setSharing(false)
  }
  async function download() {
    if (!userId) return
    setSharing(true)
    await downloadImage(imageUrl(), 'range-2026.png')
    setSharing(false)
  }

  const id = slides[index]
  return createPortal(
    <div className="ny-yr-player ny-yr-v2" role="dialog" aria-label={tn('ny.yrKicker')}>
      <StoryBg key={index} variant={SCENE[id][0]} color={SCENE[id][1]} glow={SCENE[id][2]} />
      <NewYearSnowfall count={14} className="ny-yr-snow" />
      <div className="ny-yr-bars-top" aria-hidden>
        {slides.map((s, i) => (
          <span key={s} className="ny-yr-progress">
            <i ref={i === index ? barRef : undefined} style={{ transform: i < index ? 'scaleX(1)' : 'scaleX(0)' }} />
          </span>
        ))}
      </div>
      <button className="ny-yr-close" onClick={onClose} aria-label={tn('common.close')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <div
        className="ny-yr-stage"
        onPointerDown={() => {
          paused.current = true
          pressAt.current = performance.now()
        }}
        onPointerUp={(e) => {
          paused.current = false
          if (performance.now() - pressAt.current > 350) return
          if ((e.target as HTMLElement).closest('button')) return
          const r = e.currentTarget.getBoundingClientRect()
          step(e.clientX - r.left < r.width * 0.33 ? -1 : 1)
        }}
        onPointerLeave={() => (paused.current = false)}
      >
        <div key={id} className="ny-yr-slide-wrap">
          <Slide id={id} d={data} />
        </div>
      </div>
      {id === 'final' && (
        <div className="ny-yr-actions">
          <button className="btn-primary" onClick={() => void share()} disabled={sharing || !userId}>
            {tn('ny.yrShare')}
          </button>
          <button className="btn-secondary" onClick={() => void download()} disabled={sharing || !userId}>
            {tn('ny.yrDownload')}
          </button>
        </div>
      )}
    </div>,
    document.body,
  )
}

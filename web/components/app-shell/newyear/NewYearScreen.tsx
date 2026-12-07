'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { BackButton } from '@/components/app-shell/BackButton'
import { SkinPreview } from '@/components/app-shell/SkinPreview'
import { NewYearSnowfall } from '@/components/app-shell/newyear/NewYearLoading'
import { AdventCalendar } from '@/components/app-shell/newyear/AdventCalendar'
import { YearRecapPlayer } from '@/components/app-shell/newyear/YearRecap'
import { YearTopCard } from '@/components/app-shell/newyear/YearTopModal'
import { useAuth } from '@/components/providers/AuthProvider'
import { useProfile } from '@/lib/supabase/queries'
import { useClaimNyAdvent, useNyAdvent, useYearRecap, type AdventClaim, type AdventState, type YearRecap } from '@/lib/supabase/queries/newYear'
import { DEFAULT_TERRITORY_COLOR } from '@/lib/data/territoryColors'
import { NY_COLLECTION_DISCOUNT, NY_ITEMS, NY_SALE_PERCENT, isAdventOver, isNySaleActive } from '@/lib/newYear'
import { useNow } from '@/lib/useNow'
import { useI18n } from '@/lib/i18n'
import { tn } from '@/lib/i18n/runtime'

// Экран «Новый год в RANGE» (04.12.2026; 05.12 переделан по просьбе владельца): шапка с гирляндой и обратным отсчётом до
// полуночи 31 декабря, адвент-календарь «До Нового года» (5–31 декабря), «Мой год в RANGE» (итоги — только по кнопке,
// без цифр на карточке), общий блок: новогодняя коллекция и скидка 40% на монеты и ключи за Звёзды. Праздничные задания на экране
// больше не показываются (сами задания остаются в «Челленджах»). Открывается с плашки в профиле, из поздравления 31.12
// и ссылкой ?year=1. Раскладка — NewYearBody: её же показывает отчёт /new-year-preview с тестовыми данными.

export type NewYearBodyProps = {
  advent: AdventState | null
  onClaim: (day: number) => Promise<AdventClaim>
  year: YearRecap | null
  yearUserId: string | null
  skinColor: string
  onOpenShop: () => void
  onOpenTopUp: () => void
  // Для отчёта: показать скидку независимо от даты.
  saleOn?: boolean
}

// Полночь 1 января по времени устройства.
const NEW_YEAR_LOCAL = () => new Date(2027, 0, 1, 0, 0, 0).getTime()

function Countdown() {
  const now = useNow(1000)
  const left = Math.max(0, NEW_YEAR_LOCAL() - now)
  if (left === 0) return <div className="ny-hero-hny">{tn('ny.heroHny')}</div>
  const d = Math.floor(left / 86_400_000)
  const h = Math.floor(left / 3_600_000) % 24
  const m = Math.floor(left / 60_000) % 60
  const cell = (v: number, label: string) => (
    <span className="ny-cd-cell">
      <b suppressHydrationWarning>{String(v).padStart(2, '0')}</b>
      <span>{label}</span>
    </span>
  )
  return (
    <div className="ny-cd" aria-label={tn('ny.heroCountdown')}>
      {cell(d, tn('ny.cdDays', { count: d }))}
      <i className="ny-cd-sep">:</i>
      {cell(h, tn('ny.cdHours', { count: h }))}
      <i className="ny-cd-sep">:</i>
      {cell(m, tn('ny.cdMin', { count: m }))}
    </div>
  )
}

const HERO_BULBS = 11

export function NewYearBody({ advent, onClaim, year, yearUserId, skinColor, onOpenShop, onOpenTopUp, saleOn }: NewYearBodyProps) {
  const { lang } = useI18n()
  const [yearOpen, setYearOpen] = useState(false)
  const sale = saleOn ?? isNySaleActive()
  // Есть итоги — сразу карточка, как окно «Мой год», под шапкой; тизер остаётся, только пока итогов нет.
  const yearTop = !!year
  return (
    <div className="ny-screen">
      <div className="ny-hero">
        <span className="ny-hero-glow" aria-hidden />
        <NewYearSnowfall count={22} />
        <span className="ny-hero-garland" aria-hidden>
          {Array.from({ length: HERO_BULBS }, (_, i) => (
            <i key={i} style={{ '--i': i } as CSSProperties} />
          ))}
        </span>
        <div className="ny-hero-kicker">{tn('ny.heroKicker')}</div>
        <div className="ny-hero-title">
          <span>{tn('ny.heroTitle1')}</span>
          <span className="ny-hero-title-2">{tn('ny.heroTitle2')}</span>
        </div>
        <Countdown />
        <div className="ny-hero-sub">{tn('ny.screenSub')}</div>
      </div>

      {yearTop && year && <YearTopCard inline data={year} userId={yearUserId} onWatch={() => setYearOpen(true)} />}

      {/* С 1 января календаря нет (база отдаёт пусто): блок просто пропадает, «Мой год» и коллекция остаются до 15 января. */}
      {advent ? (
        <AdventCalendar state={advent} color={skinColor} onClaim={onClaim} />
      ) : !isAdventOver() ? (
        <div className="ny-card ny-card-muted">{tn('ny.advSoon')}</div>
      ) : null}

      {!yearTop && <div className="ny-year-card">
        <span className="ny-year-sparkles" aria-hidden>
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} style={{ '--i': i, left: `${64 + ((i * 41) % 32)}%`, top: `${10 + ((i * 37) % 60)}%` } as CSSProperties} />
          ))}
        </span>
        <div className="ny-year-num" aria-hidden>
          2026
        </div>
        <div className="ny-year-title">{tn('ny.yearTitle')}</div>
        <div className="ny-year-sub">{tn('ny.yearTeaser')}</div>
        <button type="button" className="ny-year-btn tap-scale" onClick={() => year && setYearOpen(true)} disabled={!year}>
          {year ? tn('ny.yearWatch') : tn('ny.yearLoading')}
          {year && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          )}
        </button>
      </div>}

      {/* Общий блок (05.12.2026): новогодняя коллекция и скидка −40% на монеты и ключи. */}
      <div className="ny-collection">
        <span className="ny-collection-badge">{tn('ny.collectionBadge')}</span>
        {sale && <span className="ny-collection-discount">−{NY_COLLECTION_DISCOUNT}%</span>}
        <button type="button" className="ny-collection-main tap-scale" onClick={onOpenShop}>
          <span className="ny-collection-hexes" aria-hidden>
            {[NY_ITEMS.garlandSkin, NY_ITEMS.snowflakesSkin, NY_ITEMS.ornamentSkin].map((id, i) => (
              <span key={id} className={`ny-collection-hex h${i}`}>
                <SkinPreview skinId={id} color={skinColor} width={i === 1 ? 104 : 82} />
              </span>
            ))}
          </span>
          <span className="ny-collection-title">{tn('ny.shopTitle')}</span>
          <span className="ny-collection-sub">{tn('ny.collectionSub')}</span>
          <span className="ny-collection-cta">
            {tn('ny.collectionCta')}
            <Chevron />
          </span>
        </button>
        {sale && (
          <button type="button" className="ny-collection-sale tap-scale" onClick={onOpenTopUp}>
            <span className="ny-sale-badge">−{NY_SALE_PERCENT}%</span>
            <span className="ny-card-text">
              <b>{tn('ny.saleTitle')}</b>
              <span>{tn('ny.saleSub')}</span>
            </span>
            <Chevron />
          </button>
        )}
      </div>

      {yearOpen && year && <YearRecapPlayer data={year} userId={yearUserId} lang={lang} onClose={() => setYearOpen(false)} />}
    </div>
  )
}

function Chevron() {
  return (
    <svg className="ny-card-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 5l7 7-7 7" />
    </svg>
  )
}

export function NewYearScreen({
  onBack,
  onOpenShop,
  onOpenTopUp,
  openYear = false,
  onYearConsumed,
}: {
  onBack: () => void
  onOpenShop: () => void
  onOpenTopUp: () => void
  // ?year=1 (поздравление 31.12): сразу открыть «Мой год в RANGE».
  openYear?: boolean
  // Флаг «открыть историю» одноразовый: после показа экран его снимает, иначе «Назад» из магазина снова откроет историю.
  onYearConsumed?: () => void
}) {
  const { user } = useAuth()
  const { data: profile } = useProfile(user?.id ?? null)
  const { data: advent } = useNyAdvent()
  const claim = useClaimNyAdvent()
  const { data: year } = useYearRecap()
  const { lang } = useI18n()
  const [autoYear, setAutoYear] = useState(openYear)
  useEffect(() => {
    if (openYear) onYearConsumed?.()
  }, [openYear, onYearConsumed])
  return (
    <>
      <div className="header-row">
        <BackButton onClick={onBack} registerNative={false} />
        {/* Заголовок «Новый год» здесь не пишем: его дублирует шапка-блок ниже (05.12.2026). */}
      </div>
      <div className="screen-inner">
        <NewYearBody
          advent={advent ?? null}
          onClaim={(day) => claim.mutateAsync(day)}
          year={year ?? null}
          yearUserId={user?.id ?? null}
          skinColor={profile?.territoryColor ?? DEFAULT_TERRITORY_COLOR}
          onOpenShop={onOpenShop}
          onOpenTopUp={onOpenTopUp}
        />
      </div>
      {autoYear && year && <YearRecapPlayer data={year} userId={user?.id ?? null} lang={lang} onClose={() => setAutoYear(false)} />}
    </>
  )
}

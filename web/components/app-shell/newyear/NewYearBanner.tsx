'use client'

import { useNyAdvent } from '@/lib/supabase/queries/newYear'
import { hapticTap } from '@/lib/telegram/haptics'
import { tn } from '@/lib/i18n/runtime'
import { adventDateOfDay } from '@/lib/newYear'

// Плашка «Новый год в RANGE» в профиле (05.12.2026, вместо стикера «12 дней» на карте): между статистикой и
// «Челленджами»/«Магазином», в их же стиле (profile-cta-btn), только красная и во всю ширину. Ведёт на экран события.
// Пока сегодняшняя дверца календаря не открыта — точка на иконке и «N декабря: открой дверцу». `today` можно передать
// снаружи (отчёт /new-year-preview).
export function NewYearBanner({ onOpen, today: todayProp }: { onOpen: () => void; today?: number | null }) {
  const { data: advent } = useNyAdvent(todayProp === undefined)
  const today = todayProp !== undefined ? todayProp : (advent?.days.find((d) => d.status === 'today')?.day ?? null)
  return (
    <div className="profile-cta-row">
      <button
        type="button"
        className="profile-cta-btn profile-cta-ny tap-scale"
        data-tour="ny-banner"
        onClick={() => {
          hapticTap()
          onOpen()
        }}
      >
        <div className="profile-cta-pattern" />
        <span className="profile-cta-arrow">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </span>
        <span className="profile-cta-icon">
          {/* Подарок линией, как иконки соседних карточек. */}
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3.5" y="8" width="17" height="4.5" rx="1.2" />
            <path d="M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5M12 8v13" />
            <path d="M12 8C10.5 4.5 6.5 4 6.5 6.3 6.5 8 10 8 12 8zM12 8c1.5-3.5 5.5-4 5.5-1.7C17.5 8 14 8 12 8z" />
          </svg>
          {today && <span className="ny-cta-dot" aria-hidden />}
        </span>
        <span className="profile-cta-title">{tn('ny.screenTitle')}</span>
        <span className="profile-cta-sub">{today ? tn('ny.bannerToday', { n: adventDateOfDay(today) }) : tn('ny.bannerSub')}</span>
      </button>
    </div>
  )
}

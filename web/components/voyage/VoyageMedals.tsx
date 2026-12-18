import type { CSSProperties } from 'react'
import type { TKey } from '@/lib/i18n/core'
import { tn } from '@/lib/i18n/runtime'

// Медали «Кругосветки» (черновик 18.12.2026): нарисованы так же, как медали профиля (.award-medal, двухцветный знак:
// белая фигура и вырезы цвета медали). В кольце медалей профиля с 18.12.2026 (AWARD_COLOR / AwardKind в awardIcons).
export type VoyageMedalKind = 'voyage_lap' | 'voyage_city_month'

const CUT: CSSProperties = { fill: 'var(--c)' }

export const VOYAGE_MEDAL: Record<VoyageMedalKind, { title: TKey; color: string; colorHi: string; icon: React.ReactNode }> = {
  // «Кругосветчик»: клан прошёл полный круг — глобус в кольце из двух стрелок.
  voyage_lap: {
    title: 'voyage.medalLap',
    color: '#1B93B3',
    colorHi: '#BDEEF8',
    icon: (
      <svg viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="6.4" fill="currentColor" />
        <path d="M5.6 12h12.8M12 5.6c-2.3 2.2-2.3 10.6 0 12.8M12 5.6c2.3 2.2 2.3 10.6 0 12.8M6.9 8.6h10.2M6.9 15.4h10.2" fill="none" style={{ stroke: 'var(--c)' }} strokeWidth="1" strokeLinecap="round" />
        <path d="M2.98 8.72A9.6 9.6 0 0 1 16.8 3.69" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <polygon points="18.6,4.7 17.6,2.1 15.8,5.3" fill="currentColor" />
        <path d="M21.02 15.28A9.6 9.6 0 0 1 7.2 20.31" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <polygon points="5.4,19.3 6.4,21.9 8.2,18.7" fill="currentColor" />
      </svg>
    ),
  },
  // «Город месяца»: кланы города прошли за месяц больше всех — корона над городом.
  voyage_city_month: {
    title: 'voyage.medalCity',
    color: '#D2901A',
    colorHi: '#FFE7AE',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M6.6 9.2 5.7 3.9l3.3 2.5L12 2.3l3 4.1 3.3-2.5-.9 5.3z" fill="currentColor" />
        <circle cx="12" cy="6.9" r="1" style={CUT} />
        <path d="M4.2 20.6v-7.2h4v7.2zM9.8 20.6V10.8h4.4v9.8zM15.8 20.6v-5.6h4v5.6z" fill="currentColor" />
        <path d="M11.2 12.6h1.6v1.6h-1.6zM11.2 15.8h1.6v1.6h-1.6zM5.5 15.2h1.4v1.4H5.5zM17.1 16.6h1.4V18h-1.4z" style={CUT} />
        <rect x="3" y="20" width="18" height="1.8" rx=".9" fill="currentColor" />
      </svg>
    ),
  },
}

export function VoyageMedal({ kind, size = 40, shine = true }: { kind: VoyageMedalKind; size?: number; shine?: boolean }) {
  const m = VOYAGE_MEDAL[kind]
  return (
    <span
      className={`award-medal vy-medal${shine ? ' award-medal-shine' : ''}`}
      style={{ '--c': m.color, '--ch': m.colorHi, width: size, height: size, '--vy-medal-ic': `${Math.round(size * 0.55)}px` } as CSSProperties}
      role="img"
      aria-label={tn(m.title)}
    >
      {m.icon}
    </span>
  )
}

'use client'

import type { CSSProperties } from 'react'
import { AWARD_ICONS, AWARD_KINDS, awardMedalStyle } from '@/components/app-shell/awardIcons'
import { VOYAGE_MEDAL, type VoyageMedalKind } from '@/components/voyage/VoyageMedals'

// Демо: кольцо медалей в профиле с двумя медалями Кругосветки (11 видов). Та же разметка и стили, что у AwardsRing;
// заработанные — цветные, остальные — серые с замком (так видит свой профиль владелец).
const VOYAGE: VoyageMedalKind[] = ['voyage_lap', 'voyage_city_month']
const EARNED = new Set<string>(['weekly_rank', 'catch_of_month', 'clan_race_winner', 'voyage_lap', 'voyage_city_month'])

export function ProfileMedalsDemo({ onClose }: { onClose: () => void }) {
  const kinds = [...AWARD_KINDS, ...VOYAGE]
  const radius = 96
  const stage = (radius + 29) * 2
  return (
    <div className="pm-demo" onClick={onClose}>
      <p className="pm-demo-t">Профиль игрока · 11 видов медалей</p>
      <div className="award-ring-stage" style={{ width: stage, height: stage }}>
        <span className="pm-demo-ava">Я</span>
        {kinds.map((kind, i) => {
          const a = (i / kinds.length) * Math.PI * 2 - Math.PI / 2
          const earned = EARNED.has(kind)
          const vm = VOYAGE_MEDAL[kind as VoyageMedalKind]
          const style = vm ? ({ '--c': vm.color, '--ch': vm.colorHi } as CSSProperties) : awardMedalStyle(kind as (typeof AWARD_KINDS)[number])
          return (
            <div key={kind} className="award-ring-slot" style={{ left: `calc(50% + ${Math.cos(a) * radius}px)`, top: `calc(50% + ${Math.sin(a) * radius}px)` }}>
              <span className={`award-medal award-ring-badge${earned ? ' award-medal-shine' : ' award-medal-locked'}`} style={earned ? style : undefined}>
                {vm ? vm.icon : AWARD_ICONS[kind as (typeof AWARD_KINDS)[number]]}
              </span>
              {kind === 'voyage_lap' && <span className="award-ring-count">2</span>}
            </div>
          )
        })}
      </div>
      <p className="pm-demo-hint">Цветные — заработаны, серые — ещё нет. Нажми, чтобы закрыть.</p>
    </div>
  )
}

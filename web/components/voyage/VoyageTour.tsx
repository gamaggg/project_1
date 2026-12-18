'use client'

import '@/app/clan2.css'
import { C2Tour } from '@/components/clan2/C2Tour'
import type { TourStep } from '@/lib/clan2/tours'
import { tn } from '@/lib/i18n/runtime'
import { useUiState } from '@/lib/uiState'
import { CITIES } from '@/lib/data/city'
import { VOYAGE_PORTS } from '@/lib/data/voyageRoute'
import { KM_PER_METER, LAP_TROPHIES, NEW_COUNTRY_TROPHIES } from '@/lib/voyage/rules'
import { useState } from 'react'

// Онбординг Кругосветки (18.12.2026): при первом входе в «Битву кланов» (из чата, с экрана клана, с главной —
// все ведут в один экран) — в стиле тура клана: вступительная карточка, затем экран темнеет и подсвечивается
// переключатель, карточка клана на глобусе и вкладки. Один раз на аккаунт (user_ui_state), «Пропустить» — тоже.
const SEEN = 'voyage_tour_seen'

const STEPS: TourStep[] = [
  { target: 'voyage-switch', tab: 'clan', sub: 'week', text: 'voyage.tourSwitch' },
  { target: 'voyage-me', tab: 'clan', sub: 'world', text: 'voyage.tourRules' },
  { target: 'voyage-tabs', tab: 'clan', sub: 'world', text: 'voyage.tourTabs' },
]

const RING_COUNTRIES = new Set(VOYAGE_PORTS.map((p) => CITIES[p.id]?.country).filter(Boolean)).size

export function VoyageTour({ onOpenWorld }: { onOpenWorld: () => void }) {
  const ui = useUiState()
  const [closed, setClosed] = useState(false)
  if (closed || !ui.ready || ui.state?.[SEEN] === true) return null
  return (
    <C2Tour
      live
      steps={STEPS}
      onStep={(st) => st.sub === 'world' && onOpenWorld()}
      onClose={() => {
        ui.set(SEEN, true)
        setClosed(true)
      }}
      intro={{
        pic: (
          <svg width="92" height="92" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
          </svg>
        ),
        title: tn('voyage.tourTitle'),
        text: tn('voyage.tourText', { cities: VOYAGE_PORTS.length, countries: RING_COUNTRIES }),
        start: tn('voyage.tourStart'),
      }}
      vars={{ km: KM_PER_METER, country: NEW_COUNTRY_TROPHIES, lap: LAP_TROPHIES }}
    />
  )
}

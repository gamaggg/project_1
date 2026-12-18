'use client'

import '@/app/voyage.css'
import type { Ref } from 'react'
import { tn } from '@/lib/i18n/runtime'

// Переключатель «Неделя | Кругосветка» экрана «Битва кланов»: светлый на неделе, тёмный над глобусом
// (цвета — от .bt-shell.world в app/voyage.css). Белая плашка уезжает к выбранной кнопке.
export type BattleMode = 'week' | 'world'

export function BattleSwitch({ mode, onChange, refs, tourTarget }: { mode: BattleMode; onChange: (m: BattleMode) => void; refs?: Ref<HTMLButtonElement>[]; tourTarget?: boolean }) {
  return (
    <div className={`bt-switch${mode === 'world' ? ' at-world' : ''}`} role="tablist" aria-label={tn('voyage.battle')}>
      <span className="bt-switch-pill" aria-hidden />
      {(['week', 'world'] as BattleMode[]).map((m, i) => (
        <button
          key={m}
          ref={refs?.[i]}
          type="button"
          role="tab"
          aria-selected={mode === m}
          className={mode === m ? 'on' : ''}
          data-tour={tourTarget && m === 'world' ? 'voyage-switch' : undefined}
          onClick={() => onChange(m)}
        >
          {m === 'week' ? (
            tn('voyage.week')
          ) : (
            <>
              <svg className="bt-globe-ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
              </svg>
              {tn('voyage.title')}
            </>
          )}
        </button>
      ))}
    </div>
  )
}

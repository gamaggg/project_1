'use client'

import { useMemo, type CSSProperties } from 'react'
import { NewYearSnowfall } from '@/components/app-shell/newyear/NewYearLoading'
import type { YearRecap } from '@/lib/supabase/queries/newYear'
import { seededRandom, seedFrom } from '@/lib/seededRandom'
import { tn } from '@/lib/i18n/runtime'

const CONFETTI_COLORS = ['#FFD25E', '#FF3B30', '#38E1A0', '#FFFFFF', '#5AA9FF']

// «Мой год в RANGE» с 25 декабря (05.12.2026): окно при входе (YearTopModal) и карточка на экране «Новый год»
// (YearTopCard inline). Как окно «Итогов недели», только в новогодних цветах: большой «2026», падающий снег,
// «Смотреть мой год» открывает историю. Цифр и характера здесь нет (владелец) — они в самой истории.
export function YearTopModal({ data, userId, onWatch, onClose }: { data: YearRecap; userId: string | null; onWatch: () => void; onClose: () => void }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <YearTopCard data={data} userId={userId} onWatch={onWatch} onClose={onClose} />
    </div>
  )
}

// Сама карточка: в окне — с конфетти и «Закрыть», на экране события (inline) — без них.
export function YearTopCard({ data, userId, onWatch, onClose, inline }: { data: YearRecap; userId: string | null; onWatch: () => void; onClose?: () => void; inline?: boolean }) {
  const confetti = useMemo(() => {
    const rand = seededRandom(seedFrom(userId ?? 'year'))
    return Array.from({ length: 18 }, (_, i) => {
      const angle = rand() * Math.PI * 2
      const dist = 70 + rand() * 90
      return {
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        tx: Math.cos(angle) * dist,
        ty: Math.sin(angle) * dist - 10 + rand() * 40,
        rot: rand() * 480 - 240,
        delay: rand() * 0.2,
      }
    })
  }, [userId])

  return (
    <div
      className={`unlock-modal-card ny-year-top${inline ? ' inline' : ''}`}
      role={inline ? undefined : 'dialog'}
      aria-modal={inline ? undefined : true}
      onClick={(e) => e.stopPropagation()}
    >
      <NewYearSnowfall count={18} className="ny-year-top-snow" />
      {!inline && (
        <div className="unlock-modal-confetti">
          {confetti.map((c, i) => (
            <span
              key={i}
              className="unlock-confetti-piece"
              style={{ '--c': c.color, '--tx': `${c.tx}px`, '--ty': `${c.ty}px`, '--rot': `${c.rot}deg`, animationDelay: `${c.delay}s` } as CSSProperties}
            />
          ))}
        </div>
      )}
      <div className="unlock-modal-eyebrow">{tn('ny.yearTopEyebrow')}</div>
      <div className="ny-year-top-num">
        <span className="ny-year-top-glow" aria-hidden />
        {data.year}
      </div>
      <div className="modal-title">{tn('ny.yearTitle')}</div>
      <div className="modal-body ny-year-top-body">{tn('ny.yrIntroLine')}</div>
      <button className="btn-primary ny-year-top-watch" onClick={onWatch}>
        {tn('ny.yearTopWatch')}
      </button>
      {onClose && (
        <button className="unlock-modal-close tap-scale" onClick={onClose}>
          {tn('common.close')}
        </button>
      )}
    </div>
  )
}

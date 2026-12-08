'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { useI18n } from '@/lib/i18n'
import type { Territory } from '@/lib/data/types'

// «Защита сектора» (icon changed 24.11.2026): three lightning bolts — deliberately not
// shields, so it isn't mixed up with the slots shield (the «Под щитом» badge), which only keeps a sector from
// being taken; defense is what catches build up and knock off.
export const DEFENSE_PATH = 'M15.2 2.6 5.4 13.4h5.7L8.8 21.4l9.8-10.8h-5.7z'

// Three bolts, as many filled as the sector's defense right now (0–3).
export function DefenseShields({ value, size = 14 }: { value: number; size?: number }) {
  const { t } = useI18n()
  return (
    <span className="defense-shields" role="img" aria-label={t('defense.label', { value })}>
      {[0, 1, 2].map((i) => (
        // Cropped to the bolt itself (no empty margin in the box), so a row
        // of bolts lines up flush with the badges beside or above it.
        <svg key={i} width={Math.round(size * 0.8)} height={size} viewBox="3.5 1.5 17 21" className={i < value ? 'on' : ''} aria-hidden>
          <path d={DEFENSE_PATH} />
        </svg>
      ))}
    </span>
  )
}

// The right-hand half of the sector screen's legend card (see
// SectorLegendRow's aside): how strong the defense is and, in a few words,
// what it means for whoever is looking — the holder (and their clan) keep it
// up by fishing here; anyone else sees how many catches it would take.
// Tapping it opens the rules (DefenseSheet). Nothing for a free sector.
export function SectorDefenseAside({ territory, myClanId }: { territory: Territory; myClanId: number | null }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  if (!territory.ownerId) return null
  const value = territory.defense
  const holds = territory.status === 'mine' || territory.coHolders.some((h) => h.isMe)
  const clan = !holds && myClanId !== null && territory.ownerClanId === myClanId
  const text = holds
    ? t('defense.shortHolder')
    : clan
      ? t('defense.shortClan')
      : value > 0
        ? t('defense.shortLeft', { count: value + 1 })
        : t('defense.shortOpen')
  return (
    <>
      <button className={`standing-col standing-col-defense tap-scale${value === 0 ? ' empty' : ''}`} onClick={() => setOpen(true)}>
        <span className="standing-head">{t('defense.head')}</span>
        <span className="standing-main">
          <DefenseShields value={value} size={20} />
          <b>{t('defense.value', { value })}</b>
        </span>
        <span className="standing-hint">{text}</span>
      </button>
      {open && <DefenseSheet territoryId={territory.id} value={value} status={text} onClose={() => setOpen(false)} />}
    </>
  )
}

const RULES = ['reinforce', 'attack', 'capture', 'decay', 'shield', 'coins'] as const

const DAY_MS = 86_400_000

// What sector_defense_state (supabase-drafts/defense-timer-08-12) gives: the defense as last written and when (any
// catch here writes it again), how many days one bolt lasts with nobody catching (1; 2/3/5 on a clan's HQ with the
// «Крепость»), the fort level and the slots shield.
type DefenseState = { defense: number; defenseAt: number; decayDays: number; fort: number; shieldUntil: number | null }

function useDefenseState(territoryId: string) {
  return useQuery({
    queryKey: ['sector-defense-state', territoryId],
    queryFn: async (): Promise<DefenseState | null> => {
      // Not in lib/types.ts until the migration is applied and the types are regenerated.
      const supabase = createClient()
      const { data, error } = await (supabase.rpc as unknown as (fn: string, args: object) => Promise<{ data: unknown; error: unknown }>).call(
        supabase,
        'sector_defense_state',
        { p_territory_id: territoryId }
      )
      if (error || !data || typeof data !== 'object') return null
      const d = data as { defense?: number; defense_at?: string | null; decay_days?: number; fort?: number; shield_until?: string | null }
      if (typeof d.defense !== 'number' || !d.defense_at) return null
      return {
        defense: d.defense,
        defenseAt: Date.parse(d.defense_at),
        decayDays: Math.max(1, d.decay_days ?? 1),
        fort: d.fort ?? 0,
        shieldUntil: d.shield_until ? Date.parse(d.shield_until) : null,
      }
    },
    staleTime: 0,
    retry: false,
  })
}

function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [on])
  return now
}

const pad = (n: number) => String(n).padStart(2, '0')

// The countdown to the next bolt: «13:42:08», over a day «1 д 03:42:08».
function clock(ms: number, unitD: string) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86_400)
  const hms = `${pad(Math.floor((s % 86_400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
  return d > 0 ? `${d} ${unitD} ${hms}` : hms
}

// A coarse duration: «2 д 13 ч», «5 ч 12 мин», «12 мин».
function span(ms: number, u: { d: string; h: string; m: string }) {
  const total = Math.max(1, Math.ceil(ms / 60_000))
  const d = Math.floor(total / 1440)
  const h = Math.floor((total % 1440) / 60)
  const m = total % 60
  if (d > 0) return h > 0 ? `${d} ${u.d} ${h} ${u.h}` : `${d} ${u.d}`
  if (h > 0) return `${h} ${u.h} ${m} ${u.m}`
  return `${m} ${u.m}`
}

// The rules, same sheet as the Казна's explanation: this sector's defense
// now and what it means for the viewer on top, then how it all works.
// 08.12.2026: the green card also counts down to the next bolt going out, says when all of them go with nobody
// catching, how fast this sector's defense melts (the HQ's «Крепость» slows it) and how long the slots shield lasts.
// The bolt that goes next drains as its time runs out.
function DefenseSheet({ territoryId, value, status, onClose }: { territoryId: string; value: number; status: string; onClose: () => void }) {
  const { t } = useI18n()
  const { data: st } = useDefenseState(territoryId)
  const now = useNow(!!st)
  const period = (st?.decayDays ?? 1) * DAY_MS
  const gone = st ? Math.floor(Math.max(0, now - st.defenseAt) / period) : 0
  const live = st ? Math.max(0, st.defense - gone) : value
  // Bolt i (0-based) goes out at defenseAt + (stored - i) periods: the rightmost lit one first.
  const outAt = (i: number) => (st ? st.defenseAt + (st.defense - i) * period : 0)
  const nextAt = outAt(live - 1)
  const drain = st && live > 0 ? Math.min(1, Math.max(0, (nextAt - now) / period)) : 1
  const shieldLeft = st?.shieldUntil && st.shieldUntil > now ? st.shieldUntil - now : 0
  const u = { d: t('defense.unitD'), h: t('defense.unitH'), m: t('defense.unitM') }
  return createPortal(
    <div className="move-sheet-overlay" onClick={onClose}>
      <div className="move-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('defense.sheetTitle')}>
        <div className="move-sheet-handle" />
        <div className="move-head">
          <div>
            <div className="move-kicker">{t('defense.sheetKicker')}</div>
            <div className="move-title">{t('defense.sheetTitle')}</div>
          </div>
        </div>
        <div className="move-body">
          {st ? (
            // 08.12.2026: each bolt with the time it goes out under it — the next one counts down to the second and
            // drains from the top; one line below says how fast this sector's defense melts and how long the shield lasts.
            <div className={`defense-sheet-now${live === 0 ? ' empty' : ''}`}>
              <div className="defense-sheet-head">
                <b>{t('defense.value', { value: live })}</b>
                <span>{status}</span>
              </div>
              <div className="defense-sheet-cells" role="img" aria-label={t('defense.label', { value: live })}>
                {[0, 1, 2].map((i) => {
                  const on = i < live
                  const next = on && i === live - 1
                  return (
                    <div key={i} className={`defense-sheet-cell${on ? ' on' : ''}${next ? ' next' : ''}`}>
                      <svg width={30} height={37} viewBox="3.5 1.5 17 21" aria-hidden style={next ? { ['--drain' as string]: drain } : undefined}>
                        <path d={DEFENSE_PATH} />
                      </svg>
                      <span>{on ? (next ? clock(outAt(i) - now, u.d) : span(outAt(i) - now, u)) : '—'}</span>
                    </div>
                  )
                })}
              </div>
              <div className="defense-sheet-foot">
                <span>
                  {st.decayDays > 1 ? t('defense.paceDays', { count: st.decayDays }) : t('defense.paceDay')}
                  {st.fort > 0 && <em>{t('defense.paceFort', { level: st.fort })}</em>}
                </span>
                {shieldLeft > 0 && <span className="defense-sheet-shield">{t('defense.shieldLeft', { t: span(shieldLeft, u) })}</span>}
              </div>
            </div>
          ) : (
            <div className={`defense-sheet-now defense-sheet-top${value === 0 ? ' empty' : ''}`}>
              <DefenseShields value={value} size={30} />
              <div>
                <b>{t('defense.value', { value })}</b>
                <span>{status}</span>
              </div>
            </div>
          )}
          <ul className="defense-sheet-rules">
            {RULES.map((r) => (
              <li key={r}>{t(`defense.rules.${r}`)}</li>
            ))}
          </ul>
          <button className="btn-primary" style={{ margin: '16px 0 18px' }} onClick={onClose}>
            {t('defense.ok')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

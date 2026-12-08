'use client'

import { useEffect, useState } from 'react'
import { mapRecap, recapSlides, sizedPhoto, type RawRecap, type SlideId } from '@/lib/recap'
import { RecapPlayer } from '@/components/recap/WeekRecap'
import { RecapSlide, SLIDE_BG, SLIDE_H, SLIDE_W } from '@/components/recap/RecapSlide'
import { useI18n } from '@/lib/i18n'
import snapshot from './batumi-2026-11-30.json'

const DATA = mapRecap(snapshot as unknown as RawRecap)
// ?frames[=slide][&z=zoom][&m=0.3,1] — every slide frozen at these moments of its entrance (0…1 of ENTRANCE_MS), to check overlaps frame by frame.
const MOMENTS = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1]

function Frames({ only, z, moments }: { only: SlideId | null; z: number | null; moments: number[] }) {
  const { t, lang } = useI18n()
  const ids = recapSlides(DATA).filter((id) => !only || id === only)
  const zoom = z ?? (only ? 0.19 : 0.16)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: 16, background: '#111', color: '#fff' }}>
      {ids.map((id) => (
        <div key={id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <b>{id}</b>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {moments.map((m) => (
              <div key={m} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ width: SLIDE_W, height: SLIDE_H, zoom, background: SLIDE_BG[id], overflow: 'hidden', position: 'relative' }}>
                  <RecapSlide
                    id={id}
                    env={{
                      data: DATA, city: 'batumi', lang, t, anim: m,
                      img: (u, w, h) => sizedPhoto(u, w, h), logo: '/brand/logo_2.svg',
                      fonts: { display: 'var(--font-display), Oswald, sans-serif', body: 'var(--font-manrope), Manrope, sans-serif' },
                    }}
                  />
                </div>
                <span style={{ fontSize: 11 }}>{(m * 2.4).toFixed(1)} с</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function WeekPreview() {
  const [open, setOpen] = useState(true)
  const [run, setRun] = useState(0)
  const [frames, setFrames] = useState<{ on: boolean; only: SlideId | null; z: number | null; moments: number[] }>({ on: false, only: null, z: null, moments: MOMENTS })
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(true)
    const q = new URLSearchParams(window.location.search)
    if (q.has('frames')) setFrames({ on: true, only: (q.get('frames') || null) as SlideId | null, z: q.get('z') ? Number(q.get('z')) : null, moments: q.get('m') ? q.get('m')!.split(',').map(Number) : MOMENTS })
  }, [])
  if (!ready) return null
  if (frames.on) return <Frames only={frames.only} z={frames.z} moments={frames.moments} />
  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b1220' }}>
      {open ? (
        <RecapPlayer key={run} city="batumi" data={DATA} onClose={() => setOpen(false)} onFindFree={() => setOpen(false)} />
      ) : (
        <button
          onClick={() => { setRun((n) => n + 1); setOpen(true) }}
          style={{ padding: '16px 28px', borderRadius: 16, border: 0, background: '#FFD23F', color: '#3B1A00', fontSize: 18, fontWeight: 800 }}
        >
          Открыть итоги недели заново
        </button>
      )}
    </div>
  )
}

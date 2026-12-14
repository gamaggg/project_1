'use client'

import { useEffect, useState } from 'react'
import { PARTNER_EVENTS, PartnerEventCard } from '@/components/app-shell/PartnerEventOffer'

// Dev-only: /event-preview shows the last event, /event-preview?i=0 the first.
export function EventPreview() {
  const [open, setOpen] = useState(true)
  const [i, setI] = useState<number | null>(null)

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('i')
    const n = Number(raw)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL, only available after mount
    setI(raw !== null && Number.isInteger(n) && n >= 0 && n < PARTNER_EVENTS.length ? n : PARTNER_EVENTS.length - 1)
  }, [])

  if (i === null) return null
  return (
    <div style={{ minHeight: '100dvh', background: '#cfe3ea', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {open ? <PartnerEventCard event={PARTNER_EVENTS[i]} onClose={() => setOpen(false)} /> : <button className="btn-secondary" style={{ width: 200 }} onClick={() => setOpen(true)}>Открыть снова</button>}
    </div>
  )
}

'use client'

import { useState } from 'react'
import { PartnerEventCard } from '@/components/app-shell/PartnerEventOffer'

export function EventPreview() {
  const [open, setOpen] = useState(true)
  return (
    <div style={{ minHeight: '100dvh', background: '#cfe3ea', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {open ? <PartnerEventCard onClose={() => setOpen(false)} /> : <button className="btn-secondary" style={{ width: 200 }} onClick={() => setOpen(true)}>Открыть снова</button>}
    </div>
  )
}

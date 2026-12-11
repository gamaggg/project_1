'use client'

import '@/app/partner-points.css'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '@/components/providers/AuthProvider'
import { copyText } from '@/components/app-shell/PartnerPointSheet'
import { openExternal } from '@/lib/openExternal'
import { hapticTap } from '@/lib/telegram/haptics'
import { tourLocked } from '@/lib/tourLock'
import { useUiState } from '@/lib/uiState'
import { useNow } from '@/lib/useNow'
import { tn } from '@/lib/i18n/runtime'
import type { CityId } from '@/lib/data/city'

// A partner's event, once per account: WTFish's winter meetup «Jingle Baits» (20.12.2026, Moscow).
// Only for players whose own city is Moscow, only on the map, and only after the player has stayed on the
// map for 3 seconds — someone who opens the app straight into adding a catch is not stopped. Leaving the map
// before that starts the count again next time. Counted as seen the moment it appears; gone after the event.
// A one-off: for the next event, change EVENT (or remove the component).
const EVENT = {
  key: 'event_wtfish_jingle_baits_2026',
  city: 'moscow' as CityId,
  endsAt: Date.parse('2026-12-20T12:00:00+03:00'),
  image: '/partners/moscow/jingle-baits.jpg',
  title: 'Jingle Baits',
  promoCode: 'RANGE10',
  discount: '−10%',
  moreUrl: 'https://t.me/wtfish_ru',
  siteUrl: 'https://wtfish.ru/',
}
const DELAY_MS = 3000
const storageKey = (userId: string) => `fishzone:${EVENT.key}:${userId}`
const busy = () => tourLocked() || !!document.querySelector('.modal-overlay, .move-sheet-overlay, .recap-player, .tour-root')

export function PartnerEventOffer({ blocked, city }: { blocked: boolean; city: CityId | null }) {
  const { user } = useAuth()
  const ui = useUiState()
  const now = useNow()
  const [seenHere, setSeenHere] = useState<boolean | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!user) return
    let seen = false
    try {
      seen = localStorage.getItem(storageKey(user.id)) !== null
    } catch {
      // Storage blocked: the account's flag alone decides.
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser storage, only available after mount
    setSeenHere(seen)
  }, [user])

  const due =
    !!user && ui.ready && seenHere === false && ui.state?.[EVENT.key] !== true && city === EVENT.city && now < EVENT.endsAt && !blocked && !open

  useEffect(() => {
    if (!due || !user) return
    let timer = 0
    const tryShow = () => {
      // Another window or tour is up: wait it out, then give the map its 3 seconds again.
      if (busy()) {
        timer = window.setTimeout(tryShow, DELAY_MS)
        return
      }
      try {
        localStorage.setItem(storageKey(user.id), '1')
      } catch {
        // As above.
      }
      setSeenHere(true)
      ui.set(EVENT.key, true)
      setOpen(true)
    }
    timer = window.setTimeout(tryShow, DELAY_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ui.set is stable per user; the rest is in due
  }, [due, user])

  if (!open) return null
  return createPortal(<PartnerEventCard onClose={() => setOpen(false)} />, document.body)
}

export function PartnerEventCard({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState<null | boolean>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (timer.current) clearTimeout(timer.current)
    }
  }, [onClose])

  const copy = async () => {
    hapticTap()
    setCopied(await copyText(EVENT.promoCode))
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(null), 2200)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card pe-card" role="dialog" aria-modal="true" aria-label={EVENT.title} onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="pe-poster" src={EVENT.image} alt={tn('partner.eventAlt')} decoding="async" />
        <button className="modal-close pe-close tap-scale" onClick={onClose} aria-label={tn('partner.close')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#17181B" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div className="pe-body">
          <div className="pe-when">{tn('partner.eventWhen')}</div>
          <p className="pe-text">{tn('partner.eventText')}</p>
          <button className={`pe-coupon${copied ? ' pe-coupon-on' : ''}`} onClick={copy}>
            <span className="pe-coupon-off">{EVENT.discount}</span>
            <span className="pe-coupon-code">
              <small>{tn('partner.eventPromo')}</small>
              <b>{EVENT.promoCode}</b>
            </span>
            <span className="pe-coupon-icon" aria-hidden>
              {copied ? (
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="11" height="11" rx="2.5" />
                  <path d="M5 15V6a2 2 0 0 1 2-2h8" />
                </svg>
              )}
            </span>
          </button>
          <p className={`pe-hint${copied ? ' pe-hint-on' : ''}`} aria-live="polite">
            {copied === null ? tn('partner.eventTap') : copied ? tn('partner.codeCopied') : tn('common.copyFailed')}
          </p>
          <div className="pe-actions">
            <button className="pp-act" onClick={() => openExternal(EVENT.moreUrl)}>
              {tn('partner.eventMore')}
            </button>
            <button className="pp-act pp-act-main" onClick={() => openExternal(EVENT.siteUrl)}>
              {tn('partner.eventSite')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

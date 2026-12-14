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
import type { TKey } from '@/lib/i18n/core'
import type { CityId } from '@/lib/data/city'

// Partner windows, each once per account. Only for players whose own city matches, only on the map, and only
// after the player has stayed on the map for 3 seconds — someone who opens the app straight into adding a catch
// is not stopped. Leaving the map before that starts the count again next time. Counted as seen the moment it
// appears; gone after `endsAt`. At most one window per app launch: if two are due, the next one waits for the
// next launch. One-offs: add an entry for the next event, drop the old ones once they are over.
type PartnerEvent = {
  key: string
  city: CityId
  endsAt: number
  image: string
  /** Poster frame: 5/4 for a wide poster, 1/1 for a square one. */
  aspect: string
  title: string
  /** Coupon to copy, optional. */
  coupon?: { code: string; discount: string }
  alt: TKey
  when: TKey
  text: TKey
  /** Secondary button (left), optional. */
  more?: { label: TKey; url: string }
  site: { label: TKey; url: string }
}

export const PARTNER_EVENTS: PartnerEvent[] = [
  // WTFish's winter meetup «Jingle Baits» (20.12.2026, Moscow).
  {
    key: 'event_wtfish_jingle_baits_2026',
    city: 'moscow',
    endsAt: Date.parse('2026-12-20T12:00:00+03:00'),
    image: '/partners/moscow/jingle-baits.jpg',
    aspect: '5/4',
    title: 'Jingle Baits',
    coupon: { code: 'RANGE10', discount: '−10%' },
    alt: 'partner.eventAlt',
    when: 'partner.eventWhen',
    text: 'partner.eventText',
    more: { label: 'partner.eventMore', url: 'https://t.me/wtfish_ru' },
    site: { label: 'partner.eventSite', url: 'https://wtfish.ru/' },
  },
  // WTFish's New Year sale; the timer on their page runs out on 21.12 around 17:00 MSK.
  {
    key: 'event_wtfish_ny_sale_2026',
    city: 'moscow',
    endsAt: Date.parse('2026-12-21T17:00:00+03:00'),
    image: '/partners/moscow/ny-sale.jpg',
    aspect: '1/1',
    title: 'WTFish',
    alt: 'partner.saleAlt',
    when: 'partner.saleWhen',
    text: 'partner.saleText',
    site: { label: 'partner.saleSite', url: 'https://wtfish.ru/special-offers/novogodnyaya-rasprodazha-2026' },
  },
]

const DELAY_MS = 3000
const storageKey = (key: string, userId: string) => `fishzone:${key}:${userId}`
// One window per app launch across all events.
let shownThisLaunch = false
const busy = () => tourLocked() || !!document.querySelector('.modal-overlay, .move-sheet-overlay, .recap-player, .tour-root')

export function PartnerEventOffer({ blocked, city }: { blocked: boolean; city: CityId | null }) {
  const { user } = useAuth()
  const ui = useUiState()
  const now = useNow()
  // Keys already seen on this device (null until read after mount).
  const [seenHere, setSeenHere] = useState<Set<string> | null>(null)
  const [open, setOpen] = useState<PartnerEvent | null>(null)

  useEffect(() => {
    if (!user) return
    const seen = new Set<string>()
    for (const e of PARTNER_EVENTS) {
      try {
        if (localStorage.getItem(storageKey(e.key, user.id)) !== null) seen.add(e.key)
      } catch {
        // Storage blocked: the account's flag alone decides.
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser storage, only available after mount
    setSeenHere(seen)
  }, [user])

  const event =
    !!user && ui.ready && seenHere && !blocked && !open && !shownThisLaunch
      ? PARTNER_EVENTS.find((e) => !seenHere.has(e.key) && ui.state?.[e.key] !== true && city === e.city && now < e.endsAt) ?? null
      : null

  useEffect(() => {
    if (!event || !user) return
    let timer = 0
    const tryShow = () => {
      // Another window or tour is up: wait it out, then give the map its 3 seconds again.
      if (busy()) {
        timer = window.setTimeout(tryShow, DELAY_MS)
        return
      }
      try {
        localStorage.setItem(storageKey(event.key, user.id), '1')
      } catch {
        // As above.
      }
      shownThisLaunch = true
      setSeenHere((prev) => new Set(prev).add(event.key))
      ui.set(event.key, true)
      setOpen(event)
    }
    timer = window.setTimeout(tryShow, DELAY_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ui.set is stable per user; the rest is in event
  }, [event?.key, user])

  if (!open) return null
  return createPortal(<PartnerEventCard event={open} onClose={() => setOpen(null)} />, document.body)
}

export function PartnerEventCard({ event, onClose }: { event: PartnerEvent; onClose: () => void }) {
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
    if (!event.coupon) return
    setCopied(await copyText(event.coupon.code))
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(null), 2200)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card pe-card" role="dialog" aria-modal="true" aria-label={event.title} onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="pe-poster" src={event.image} alt={tn(event.alt)} style={{ aspectRatio: event.aspect }} decoding="async" />
        <button className="modal-close pe-close tap-scale" onClick={onClose} aria-label={tn('partner.close')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#17181B" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div className="pe-body">
          <div className="pe-when">{tn(event.when)}</div>
          <p className="pe-text">{tn(event.text)}</p>
          {event.coupon && (
            <>
              <button className={`pe-coupon${copied ? ' pe-coupon-on' : ''}`} onClick={copy}>
                <span className="pe-coupon-off">{event.coupon.discount}</span>
                <span className="pe-coupon-code">
                  <small>{tn('partner.eventPromo')}</small>
                  <b>{event.coupon.code}</b>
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
            </>
          )}
          <div className="pe-actions">
            {event.more && (
              <button className="pp-act" onClick={() => openExternal(event.more!.url)}>
                {tn(event.more.label)}
              </button>
            )}
            <button className="pp-act pp-act-main" onClick={() => openExternal(event.site.url)}>
              {tn(event.site.label)}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

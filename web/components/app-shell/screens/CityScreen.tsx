'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react'
import { CITIES, NOT_A_COUNTRY, launchedCountries, type CityId, type CityInfo, type CountryId } from '@/lib/data/city'
import { Flag } from '@/components/app-shell/Flag'
import { BackButton } from '@/components/app-shell/BackButton'
import { CityRequestModal } from '@/components/app-shell/onboarding/CityRequestModal'
import { tn } from '@/lib/i18n/runtime'
import type { TKey } from '@/lib/i18n/core'
import { cityHaystack, normQuery } from '@/lib/data/citySearch'
import { cityWaterNote } from '@/lib/data/cityWaterNote'
import { CityMap } from '@/components/app-shell/CityMap'
import { useTelegramBackButton } from '@/lib/telegram/useTelegramBackButton'

// «Город» from the profile (11.12.2026, in place of the old CityPickerModal, which in Telegram slid under the
// top buttons and hid the cities behind one open country at a time). A full screen: search over every city at
// once, the city the player is in now on top, all countries open, and under each city what water it has.
// The search reads a city's name and its country (not the water: the owner's call, 11.12.2026), in Russian
// and in Latin letters (a phone keeps only its own language's dictionary, so «baku» is found by transliterating
// «Баку»), plus English and Georgian when that dictionary is loaded. Tapping a city changes it straight away (FishZoneApp.changeCity
// opens the map); tapping the current one just goes back.
// 12.12.2026, with 71 cities (Russia alone has 30): without a search the screen lists the countries, the
// player's own first; a tap opens that country's cities on the same screen. Back (ours or Telegram's, via
// `backRef`, which FishZoneApp's Screen calls first) closes the country before it closes the screen.
// 15.12.2026 (the owner: the small map was awkward to pinch and drag): the screen IS the map now, edge to edge
// and under Telegram's own bar, opening on every country at once. Over it: the search (its results drop down
// under it) and a «Списком» button that pulls up the countries / cities as a sheet; a country tapped on the map
// gets a chip at the bottom that opens its list. A search that finds nothing offers «Нет твоего города?» as a
// real button, the request modal opening with what was typed. Mapbox's logo and «i» stay, but are not tappable.
// 15.12.2026: the same screen is the last step of sign-up (CityStep): `city` is null there (no city yet, so no
// «сейчас» marks and no player's chip, a «Где будешь ловить?» label instead), `intro` registers Telegram's own
// «Назад» itself (no FishZoneApp Screen around it) and `preview` keeps the request modal from sending.

function distanceKm(a: [number, number], b: [number, number]): number {
  const r = Math.PI / 180
  const dLat = (b[0] - a[0]) * r
  const dLng = (b[1] - a[1]) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

function CityRow({ city, current, onPick, note }: { city: CityInfo; current: boolean; onPick: (id: CityId) => void; note?: string }) {
  return (
    <button type="button" className={`city-pick-row tap-scale${current ? ' current' : ''}`} onClick={() => onPick(city.id)} aria-current={current || undefined}>
      <span className="city-pick-main">
        <span className="city-pick-name">
          {city.name}
          {current && <span className="city-pick-here">{tn('cityPick.here')}</span>}
        </span>
        <span className="city-pick-sub">{note ?? cityWaterNote(city)}</span>
      </span>
      {current ? (
        <svg className="city-pick-check" width="22" height="22" viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="11" fill="var(--accent)" />
          <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg className="city-pick-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      )}
    </button>
  )
}

export function CityScreen({
  city,
  onPick,
  onBack,
  backRef,
  intro,
  preview,
}: {
  // null during sign-up: no city yet.
  city: CityId | null
  onPick: (id: CityId) => void
  onBack: () => void
  // Set to «close what is open over the map (the list, the search, a country), true if there was something»;
  // FishZoneApp's Screen asks it before popping.
  backRef?: MutableRefObject<(() => boolean) | null>
  // The sign-up step (CityStep): Telegram's «Назад» is wired here, the label says what to do.
  intro?: boolean
  // /onboarding-preview only: the request modal doesn't send.
  preview?: boolean
}) {
  const [query, setQuery] = useState('')
  // The country shown: the map flies to it, and its cities are the list's page.
  const [open, setOpen] = useState<CountryId | null>(null)
  // The list pulled up over the map.
  const [sheet, setSheet] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const [requesting, setRequesting] = useState<string | null>(null)
  // A city tapped on the map: a card over its dot to confirm (CityMap, 14.12.2026).
  const [onMap, setOnMap] = useState<CityId | null>(null)
  const [nearest, setNearest] = useState<null | { state: 'busy' } | { state: 'fail' } | { state: 'done'; city: CityId; km: number }>(null)
  // In Telegram its own «Назад» is in the bar above; our chevron would only take room from the search.
  const [viaTelegram] = useState(() => typeof window !== 'undefined' && !!window.Telegram?.WebApp?.initData)

  // The player's country first, the rest in the usual order.
  const countries = useMemo(() => {
    const all = launchedCountries()
    if (!city) return all
    const mine = CITIES[city].country
    return [...all.filter((c) => c.id === mine), ...all.filter((c) => c.id !== mine)]
  }, [city])
  const index = useMemo(() => new Map(countries.flatMap((c) => c.cities).map((c) => [c.id, cityHaystack(c)])), [countries])
  const total = index.size
  const q = normQuery(query)
  const shown = useMemo(() => {
    if (!q) return countries
    const words = q.split(' ')
    return countries
      .map((c) => ({ ...c, cities: c.cities.filter((x) => words.every((w) => index.get(x.id)!.includes(w))) }))
      .filter((c) => c.cities.length > 0)
  }, [countries, index, q])
  const found = shown.reduce((n, c) => n + c.cities.length, 0)

  const foundIds = useMemo(() => (q ? shown.flatMap((c) => c.cities.map((x) => x.id)) : null), [q, shown])
  const openCountry = open ? countries.find((c) => c.id === open) ?? null : null
  const countryCount = countries.filter((c) => !NOT_A_COUNTRY.includes(c.id)).length

  const pick = (id: CityId) => {
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    setOpen(null)
    setOnMap(null)
    setSheet(false)
    setQuery('')
    if (city && id === city) onBack()
    else onPick(id)
  }

  // What back closes first: the list, then the search, then the country, then the screen.
  const closeTop = (): boolean => {
    if (sheet && open && openCountry) {
      setOpen(null)
      return true
    }
    if (sheet) return setSheet(false), true
    if (query) return setQuery(''), true
    if (open) return setOpen(null), true
    return false
  }
  const latestClose = useRef(closeTop)
  useEffect(() => {
    latestClose.current = closeTop
  })
  useEffect(() => {
    if (!backRef) return
    backRef.current = () => latestClose.current()
    return () => {
      backRef.current = null
    }
  }, [backRef])
  const back = () => {
    if (!closeTop()) onBack()
  }
  useTelegramBackButton(intro && viaTelegram ? back : undefined)

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 })
  }, [open, sheet])

  const mapFailed = useCallback(() => setSheet(true), [])

  // The sheet follows a finger pulling it down by its top; let go past a third of its height and it closes.
  const drag = useRef<{ y: number; h: number; el: HTMLElement } | null>(null)
  const onGrab = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = (e.currentTarget.closest('.city-sheet') as HTMLElement | null)
    if (!el) return
    drag.current = { y: e.clientY, h: el.offsetHeight, el }
    e.currentTarget.setPointerCapture(e.pointerId)
    el.style.transition = 'none'
  }
  const onGrabMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    d.el.style.transform = `translateY(${Math.max(0, e.clientY - d.y)}px)`
  }
  const onGrabEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    drag.current = null
    d.el.style.transition = ''
    d.el.style.transform = ''
    if (e.clientY - d.y > d.h / 3) setSheet(false)
  }

  function findNearest() {
    if (!('geolocation' in navigator)) return setNearest({ state: 'fail' })
    setNearest({ state: 'busy' })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const me: [number, number] = [pos.coords.latitude, pos.coords.longitude]
        let best: { city: CityId; km: number } | null = null
        for (const id of index.keys()) {
          const km = distanceKm(me, CITIES[id].center)
          if (!best || km < best.km) best = { city: id, km }
        }
        setNearest(best ? { state: 'done', ...best } : { state: 'fail' })
        if (best) setOnMap(best.city)
      },
      () => setNearest({ state: 'fail' }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    )
  }

  const missing = (typed: string) => (
    <button type="button" className="city-pick-missing city-pick-missing--cta tap-scale" onClick={() => setRequesting(typed)}>
      <span className="city-pick-missing-icon" aria-hidden>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </span>
      <span className="city-pick-missing-text">
        <span className="city-pick-missing-title">{tn('onb.noCity')}</span>
        <span className="city-pick-missing-sub">{tn('cityPick.missingSub')}</span>
      </span>
      <svg className="city-pick-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M9 5l7 7-7 7" />
      </svg>
    </button>
  )

  const note = nearest?.state === 'fail' ? tn('cityPick.nearFail') : nearest?.state === 'done' && city && nearest.city === city ? tn('cityPick.nearSame') : null

  return (
    // Nothing here scrolls: a focused field or the dive could still shift the box (overflow:hidden is scrollable by
    // the browser itself), leaving the top bar cut off. Older Safari has no overflow:clip, hence the reset.
    <div className="city-full" onScroll={(e) => (e.currentTarget.scrollTop = 0)}>
      <CityMap
        className="city-map--full"
        wide
        pad={{ top: 140, bottom: 90 }}
        onFailed={mapFailed}
        countries={countries}
        current={city}
        picked={onMap}
        focus={!q && openCountry ? openCountry.id : null}
        only={foundIds}
        onCountry={(id) => {
          setOnMap(null)
          setQuery('')
          setOpen(id)
        }}
        onCity={(id) => setOnMap(id === onMap ? null : id)}
        onClose={() => setOnMap(null)}
        chooseLabel={tn('cityPick.playHere')}
        hereLabel={tn('cityPick.youHere')}
        pickedNote={nearest?.state === 'done' && nearest.city === onMap && nearest.city !== city ? tn('cityPick.nearKm', { km: Math.max(1, Math.round(nearest.km)) }) : undefined}
        dive
        onChoose={pick}
      />

      <div className="city-top">
        <div className="city-top-row">
          {!viaTelegram && <BackButton onClick={back} registerNative={false} className="city-top-back" />}
          <div className="city-pick-search city-top-search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4.5 4.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setOnMap(null)
              }}
              onFocus={() => setOnMap(null)}
              placeholder={tn('cityPick.search')}
              enterKeyHint="search"
              autoComplete="off"
              aria-label={tn('cityPick.search')}
            />
            {query && (
              <button type="button" className="city-pick-clear" onClick={() => setQuery('')} aria-label={tn('cityPick.clear')}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}
          </div>
          <button type="button" className="city-top-list tap-scale" onClick={() => setSheet(true)} aria-label={tn('cityPick.list')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M9 6h11M9 12h11M9 18h11" />
              <circle cx="4.5" cy="6" r="1.2" fill="currentColor" />
              <circle cx="4.5" cy="12" r="1.2" fill="currentColor" />
              <circle cx="4.5" cy="18" r="1.2" fill="currentColor" />
            </svg>
            <span>{tn('cityPick.list')}</span>
          </button>
        </div>

        {/* A dot tapped on the map puts the found list away, so its card is in plain view; back to the field brings it back. */}
        {q && onMap ? null : q ? (
          <div className="city-results">
            {found > 0 ? (
              <>
                <div className="city-results-label">{tn('cityPick.found', { count: found })}</div>
                <div className="city-results-scroll">
                  {shown.map((country) =>
                    country.cities.map((c) => (
                      <button key={c.id} type="button" className={`city-result tap-scale${c.id === city ? ' current' : ''}`} onClick={() => pick(c.id)}>
                        <Flag country={c.country} height={14} />
                        <span className="city-result-name">{c.name}</span>
                        <span className="city-result-country">{tn(`country.${c.country}` as TKey)}</span>
                        {c.id === city && <span className="city-pick-here">{tn('cityPick.here')}</span>}
                      </button>
                    )),
                  )}
                </div>
                {missing(query.trim())}
              </>
            ) : (
              <>
                <div className="city-pick-empty">
                  <div className="city-pick-empty-title">{tn('cityPick.nothing', { q: query.trim() })}</div>
                  <div className="city-pick-empty-sub">{tn('cityPick.nothingSub')}</div>
                </div>
                {missing(query.trim())}
              </>
            )}
          </div>
        ) : (
          <div className="city-top-chips">
            {city ? (
              <button type="button" className="city-map-now tap-scale" onClick={() => setOnMap(city)}>
                <span className="city-map-now-dot" />
                <span className="city-map-now-text">{CITIES[city].name}</span>
              </button>
            ) : (
              <div className="city-map-now city-top-ask">
                <span className="city-map-now-text">{tn('onb.whereCatch')}</span>
              </div>
            )}
            <button
              type="button"
              className="city-map-locate tap-scale"
              onClick={findNearest}
              disabled={nearest?.state === 'busy'}
              aria-label={tn('cityPick.near')}
              title={tn('cityPick.near')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={nearest?.state === 'busy' ? 'spin' : undefined}>
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                <circle cx="12" cy="12" r="6" />
                <circle cx="12" cy="12" r="2" fill="currentColor" />
              </svg>
            </button>
          </div>
        )}
        {!q && note && <div className="city-top-note">{note}</div>}
      </div>

      {!q && openCountry && !sheet && (
        <div className="city-bottom">
          <div className="city-country-chip">
            <button type="button" className="city-country-chip-main tap-scale" onClick={() => setSheet(true)}>
              <Flag country={openCountry.id} height={16} />
              <span className="city-country-chip-name">{tn(`country.${openCountry.id}` as TKey)}</span>
              <span className="city-country-chip-count">{tn('country.cities', { count: openCountry.cities.length })}</span>
              <span className="city-country-chip-list">{tn('cityPick.list')}</span>
            </button>
            <button type="button" className="city-country-chip-x" onClick={() => setOpen(null)} aria-label={tn('common.close')}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>
      )}

      <div className={`city-sheet-backdrop${sheet ? ' open' : ''}`} onClick={() => setSheet(false)} aria-hidden />
      <div className={`city-sheet${sheet ? ' open' : ''}`} role="dialog" aria-hidden={!sheet} inert={!sheet}>
        <div className="city-sheet-head" onPointerDown={onGrab} onPointerMove={onGrabMove} onPointerUp={onGrabEnd} onPointerCancel={onGrabEnd}>
          <div className="city-sheet-grab" />
          <div className="city-sheet-title-row">
            {openCountry ? (
              <button type="button" className="city-sheet-back tap-scale" onClick={() => setOpen(null)} onPointerDown={(e) => e.stopPropagation()} aria-label={tn('common.back')}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
            ) : null}
            <div className="city-sheet-title">
              {openCountry ? (
                <>
                  <Flag country={openCountry.id} height={16} />
                  <span>{tn(`country.${openCountry.id}` as TKey)}</span>
                </>
              ) : (
                <span>{tn('cityPick.countries', { count: countryCount, cities: total })}</span>
              )}
            </div>
            <button type="button" className="city-sheet-x tap-scale" onClick={() => setSheet(false)} onPointerDown={(e) => e.stopPropagation()} aria-label={tn('common.close')}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>
        <div className="city-sheet-body city-pick" ref={listRef}>
          {openCountry ? (
            <div className="city-pick-card">
              {openCountry.cities.map((c) => (
                <CityRow key={c.id} city={c} current={c.id === city} onPick={pick} />
              ))}
            </div>
          ) : (
            <div className="city-pick-card">
              {countries.map((country) => (
                <button key={country.id} type="button" className="city-pick-country-row tap-scale" onClick={() => setOpen(country.id)}>
                  <Flag country={country.id} height={20} />
                  <span className="city-pick-country-name">{tn(`country.${country.id}` as TKey)}</span>
                  {city && country.id === CITIES[city].country && <span className="city-pick-here">{tn('cityPick.here')}</span>}
                  <span className="city-pick-country-count">{tn('country.cities', { count: country.cities.length })}</span>
                  <svg className="city-pick-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              ))}
            </div>
          )}
          {missing('')}
        </div>
      </div>

      {requesting !== null && <CityRequestModal initial={requesting} preview={preview} onClose={() => setRequesting(null)} />}
    </div>
  )
}

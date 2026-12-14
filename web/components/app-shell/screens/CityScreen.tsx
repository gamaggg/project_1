'use client'

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { CITIES, NOT_A_COUNTRY, launchedCountries, type CityId, type CityInfo, type CountryId } from '@/lib/data/city'
import { Flag } from '@/components/app-shell/Flag'
import { BackButton } from '@/components/app-shell/BackButton'
import { CityRequestModal } from '@/components/app-shell/onboarding/CityRequestModal'
import { tn } from '@/lib/i18n/runtime'
import type { TKey } from '@/lib/i18n/core'
import { cityHaystack, normQuery } from '@/lib/data/citySearch'
import { cityWaterNote } from '@/lib/data/cityWaterNote'
import { CityMap } from '@/components/app-shell/CityMap'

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

// The screen's scroll container: back to its top when the list under it changes.
function scrollToTop(el: HTMLElement | null) {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) {
      p.scrollTop = 0
      return
    }
  }
}

export function CityScreen({
  city,
  onPick,
  onBack,
  backRef,
}: {
  city: CityId
  onPick: (id: CityId) => void
  onBack: () => void
  // Set to «close the open country, true if there was one»; FishZoneApp's Screen asks it before popping.
  backRef?: MutableRefObject<(() => boolean) | null>
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<CountryId | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const [requesting, setRequesting] = useState(false)
  // A city tapped on the map: shown under it as a row to confirm (CityMap, 14.12.2026).
  const [onMap, setOnMap] = useState<CityId | null>(null)
  const [nearest, setNearest] = useState<null | { state: 'busy' } | { state: 'fail' } | { state: 'done'; city: CityId; km: number }>(null)

  // The player's country first, the rest in the usual order.
  const countries = useMemo(() => {
    const all = launchedCountries()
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
  const showCountry = !q && openCountry

  const pick = (id: CityId) => {
    setOpen(null)
    setOnMap(null)
    setQuery('')
    if (id === city) onBack()
    else onPick(id)
  }
  const back = () => (open ? setOpen(null) : onBack())

  useEffect(() => {
    if (!backRef) return
    backRef.current = () => {
      if (!open) return false
      setOpen(null)
      return true
    }
    return () => {
      backRef.current = null
    }
  }, [backRef, open])

  useEffect(() => {
    scrollToTop(topRef.current)
  }, [open])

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

  return (
    <>
      <div className="header-row">
        <BackButton onClick={back} registerNative={false} />
        <div style={{ fontWeight: 800, fontSize: 15 }}>{showCountry ? tn(`country.${showCountry.id}` as TKey) : tn('nav.city')}</div>
        <div style={{ width: 36 }} />
      </div>
      <div className="screen-inner city-pick" ref={topRef}>
        <div className="city-pick-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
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

        <CityMap
          countries={countries}
          current={city}
          picked={onMap}
          focus={showCountry ? showCountry.id : null}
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
          overlay={
            <>
              <button type="button" className="city-map-now tap-scale" onClick={() => setOnMap(city)}>
                <span className="city-map-now-dot" />
                <span className="city-map-now-text">{CITIES[city].name}</span>
              </button>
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
            </>
          }
        />
        {nearest?.state === 'fail' && <div className="city-pick-note city-pick-note--map">{tn('cityPick.nearFail')}</div>}
        {nearest?.state === 'done' && nearest.city === city && <div className="city-pick-note city-pick-note--map">{tn('cityPick.nearSame')}</div>}

        {!q && !showCountry && (
          <>
            <div className="city-pick-label">{tn('cityPick.countries', { count: countries.filter((c) => !NOT_A_COUNTRY.includes(c.id)).length, cities: total })}</div>
            <div className="city-pick-card">
              {countries.map((country) => (
                <button key={country.id} type="button" className="city-pick-country-row tap-scale" onClick={() => setOpen(country.id)}>
                  <Flag country={country.id} height={20} />
                  <span className="city-pick-country-name">{tn(`country.${country.id}` as TKey)}</span>
                  {country.id === CITIES[city].country && <span className="city-pick-here">{tn('cityPick.here')}</span>}
                  <span className="city-pick-country-count">{tn('country.cities', { count: country.cities.length })}</span>
                  <svg className="city-pick-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              ))}
            </div>
          </>
        )}

        {showCountry && (
          <section className="city-pick-country city-pick-country--open">
            <div className="city-pick-country-head">
              <Flag country={showCountry.id} height={18} />
              <span className="city-pick-country-name">{tn(`country.${showCountry.id}` as TKey)}</span>
              <span className="city-pick-country-count">{tn('country.cities', { count: showCountry.cities.length })}</span>
            </div>
            <div className="city-pick-card">
              {showCountry.cities.map((c) => (
                <CityRow key={c.id} city={c} current={c.id === city} onPick={pick} />
              ))}
            </div>
          </section>
        )}

        {q && found > 0 && <div className="city-pick-label">{tn('cityPick.found', { count: found })}</div>}

        {q && shown.map((country) => (
          <section key={country.id} className="city-pick-country">
            <div className="city-pick-country-head">
              <Flag country={country.id} height={18} />
              <span className="city-pick-country-name">{tn(`country.${country.id}` as TKey)}</span>
              <span className="city-pick-country-count">{tn('country.cities', { count: country.cities.length })}</span>
            </div>
            <div className="city-pick-card">
              {country.cities.map((c) => (
                <CityRow key={c.id} city={c} current={c.id === city} onPick={pick} />
              ))}
            </div>
          </section>
        ))}

        {q && found === 0 && (
          <div className="city-pick-empty">
            <div className="city-pick-empty-title">{tn('cityPick.nothing', { q: query.trim() })}</div>
            <div className="city-pick-empty-sub">{tn('cityPick.nothingSub')}</div>
          </div>
        )}

        <button type="button" className="city-pick-missing tap-scale" onClick={() => setRequesting(true)}>
          <span className="city-pick-missing-title">{tn('onb.noCity')}</span>
          <span className="city-pick-missing-sub">{tn('cityPick.missingSub')}</span>
        </button>
      </div>
      {requesting && <CityRequestModal onClose={() => setRequesting(false)} />}
    </>
  )
}

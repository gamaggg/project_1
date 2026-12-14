'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { CITIES, launchedCountries, type CityId, type CityInfo, type CountryId } from '@/lib/data/city'
import { Flag } from '@/components/app-shell/Flag'
import { tn } from '@/lib/i18n/runtime'
import type { TKey } from '@/lib/i18n/core'
import { cityHaystack, cityMatches, normQuery } from '@/lib/data/citySearch'
import { cityWaterNote } from '@/lib/data/cityWaterNote'
import { CityMap } from '@/components/app-shell/CityMap'

// The countries as cards with their flag; a tap shows that country's cities in their place, each with the line
// about its water (cityWaterNote), like the profile's «Город» screen (CityScreen). Since 12.12.2026: before, the
// cities dropped down under the card and Russia's 30 pushed everything else far down. Back closes the country:
// CityStep owns `open` for that (its back button and Telegram's); without it the picker keeps its own.
// Registration's CityStep uses it. `variant` only picks the look: 'intro' goes on the cream sign-up screen. Above
// the countries a search field (11.12.2026): while it has text, the matching cities show as one flat list instead.
export function CountryCityPicker({
  selected,
  onSelect,
  variant,
  open: openProp,
  onOpenChange,
}: {
  selected: CityId | null
  onSelect: (city: CityId) => void
  variant: 'intro' | 'modal'
  open?: CountryId | null
  onOpenChange?: (country: CountryId | null) => void
}) {
  const countries = useMemo(() => launchedCountries(), [])
  const [openOwn, setOpenOwn] = useState<CountryId | null>(null)
  const open = openProp === undefined ? openOwn : openProp
  const setOpen = onOpenChange ?? setOpenOwn
  const selectedCountry = selected ? CITIES[selected].country : null
  const [query, setQuery] = useState('')
  // The dot tapped on the map: its card shows above it until chosen or closed.
  const [onMap, setOnMap] = useState<CityId | null>(null)
  const q = normQuery(query)
  const index = useMemo(() => countries.flatMap((c) => c.cities).map((c) => ({ c, h: cityHaystack(c) })), [countries])
  const found = useMemo(() => (q ? index.filter((x) => cityMatches(x.h, q)).map((x) => x.c) : []), [index, q])
  const foundIds = useMemo(() => (q ? found.map((c) => c.id) : null), [q, found])
  const openCountry = !q && open ? countries.find((c) => c.id === open) ?? null : null
  const topRef = useRef<HTMLDivElement>(null)

  // A country opened low on the list: bring its cities' top into view.
  useEffect(() => {
    if (open) topRef.current?.scrollIntoView({ block: 'nearest' })
  }, [open])

  const cityButton = (c: CityInfo, flag: boolean) => (
    <button key={c.id} type="button" className={`country-city${selected === c.id ? ' selected' : ''}`} onClick={() => onSelect(c.id)}>
      {flag ? <Flag country={c.country} height={14} /> : <span className="country-city-dot" />}
      <span className="country-city-text">
        <span className="country-city-name">{c.name}</span>
        <span className="country-city-sub">{cityWaterNote(c)}</span>
      </span>
    </button>
  )

  return (
    <div className={`country-list country-list--${variant}`} ref={topRef}>
      <div className="country-search">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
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
      </div>
      <CityMap
        countries={countries}
        current={selected}
        picked={onMap}
        focus={openCountry ? openCountry.id : null}
        only={foundIds}
        onCountry={(id) => {
          setOnMap(null)
          setQuery('')
          setOpen(id)
        }}
        onCity={(id) => setOnMap(id === onMap ? null : id)}
        onClose={() => setOnMap(null)}
        chooseLabel={tn('cityPick.choose')}
        hereLabel={tn('cityPick.chosen')}
        onChoose={(id) => {
          // Chosen on the map: the card says so, and its country opens below with the city marked.
          onSelect(id)
          if (!q) setOpen(CITIES[id].country)
        }}
      />
      {q && (
        <div className="country-drop-list country-found">
          {found.map((c) => cityButton(c, true))}
          {found.length === 0 && <div className="country-found-empty">{tn('cityPick.nothing', { q: query.trim() })}</div>}
        </div>
      )}
      {openCountry && (
        <>
          <div className="country-open-head">
            <Flag country={openCountry.id} height={20} />
            <span className="country-card-name">{tn(`country.${openCountry.id}` as TKey)}</span>
            <span className="country-card-count">{tn('country.cities', { count: openCountry.cities.length })}</span>
          </div>
          <div className="country-drop-list">{openCountry.cities.map((c) => cityButton(c, false))}</div>
        </>
      )}
      {!q &&
        !openCountry &&
        countries.map((country) => (
          <button
            key={country.id}
            type="button"
            className={`country-card${selectedCountry === country.id ? ' selected' : ''}`}
            onClick={() => setOpen(country.id)}
          >
            <Flag country={country.id} height={26} />
            <span className="country-card-name">{tn(`country.${country.id}` as TKey)}</span>
            <span className="country-card-count">{tn('country.cities', { count: country.cities.length })}</span>
            <svg className="country-card-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        ))}
    </div>
  )
}

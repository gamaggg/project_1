'use client'

import { useMemo, useState } from 'react'
import { CITIES, launchedCountries, type CityId, type CityInfo } from '@/lib/data/city'
import { Flag } from '@/components/app-shell/Flag'
import { BackButton } from '@/components/app-shell/BackButton'
import { CityRequestModal } from '@/components/app-shell/onboarding/CityRequestModal'
import { tn } from '@/lib/i18n/runtime'
import { hasDict, translate, type Lang, type TKey } from '@/lib/i18n/core'

// «Город» from the profile (11.12.2026, in place of the old CityPickerModal, which in Telegram slid under the
// top buttons and hid the cities behind one open country at a time). A full screen: search over every city at
// once, the city the player is in now on top, all countries open, and under each city what water it has.
// The search reads a city's name and its country (not the water: the owner's call, 11.12.2026), in Russian
// and in Latin letters (a phone keeps only its own language's dictionary, so «baku» is found by transliterating
// «Баку»), plus English and Georgian when that dictionary is loaded. Tapping a city changes it straight away (FishZoneApp.changeCity
// opens the map); tapping the current one just goes back.

const LANGS: Lang[] = ['ru', 'en', 'ka']
const KINDS = ['sea', 'river', 'lake', 'pond'] as const

const LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e',
  ю: 'yu', я: 'ya',
}

function norm(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е').replace(/[\s\-/.,«»"'’]+/g, ' ').trim()
}

function latin(s: string): string {
  return s.replace(/[а-я]/g, (ch) => LATIN[ch] ?? ch)
}

// Everything a city can be found by, in every language, normalised once.
function haystack(c: CityInfo): string {
  const parts: string[] = []
  for (const l of LANGS) {
    if (!hasDict(l)) continue
    parts.push(translate(l, `city.${c.id}Name` as TKey), translate(l, `country.${c.country}` as TKey))
  }
  const text = norm(parts.join(' | '))
  return `${text} | ${latin(text)}`
}

function distanceKm(a: [number, number], b: [number, number]): number {
  const r = Math.PI / 180
  const dLat = (b[0] - a[0]) * r
  const dLng = (b[1] - a[1]) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

function WaterKinds({ city }: { city: CityInfo }) {
  return (
    <span className="city-pick-kinds">
      {KINDS.filter((k) => city.waterKinds.includes(k)).map((k) => (
        <span key={k} className={`city-pick-kind city-pick-kind--${k}`}>
          {tn(`kind.${k}` as TKey)}
        </span>
      ))}
    </span>
  )
}

function CityRow({ city, current, onPick, note }: { city: CityInfo; current: boolean; onPick: (id: CityId) => void; note?: string }) {
  return (
    <button type="button" className={`city-pick-row tap-scale${current ? ' current' : ''}`} onClick={() => onPick(city.id)} aria-current={current || undefined}>
      <span className="city-pick-main">
        <span className="city-pick-name">
          {city.name}
          {current && <span className="city-pick-here">{tn('cityPick.here')}</span>}
        </span>
        <span className="city-pick-sub">{note ?? city.boundaryLabel}</span>
        <WaterKinds city={city} />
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

export function CityScreen({ city, onPick, onBack }: { city: CityId; onPick: (id: CityId) => void; onBack: () => void }) {
  const [query, setQuery] = useState('')
  const [requesting, setRequesting] = useState(false)
  const [nearest, setNearest] = useState<null | { state: 'busy' } | { state: 'fail' } | { state: 'done'; city: CityId; km: number }>(null)

  const countries = useMemo(() => launchedCountries(), [])
  const index = useMemo(() => new Map(countries.flatMap((c) => c.cities).map((c) => [c.id, haystack(c)])), [countries])
  const total = index.size
  const q = norm(query)
  const shown = useMemo(() => {
    if (!q) return countries
    const words = q.split(' ')
    return countries
      .map((c) => ({ ...c, cities: c.cities.filter((x) => words.every((w) => index.get(x.id)!.includes(w))) }))
      .filter((c) => c.cities.length > 0)
  }, [countries, index, q])
  const found = shown.reduce((n, c) => n + c.cities.length, 0)

  const pick = (id: CityId) => (id === city ? onBack() : onPick(id))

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
      },
      () => setNearest({ state: 'fail' }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    )
  }

  return (
    <>
      <div className="header-row">
        <BackButton onClick={onBack} registerNative={false} />
        <div style={{ fontWeight: 800, fontSize: 15 }}>{tn('nav.city')}</div>
        <div style={{ width: 36 }} />
      </div>
      <div className="screen-inner city-pick">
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

        {!q && (
          <>
            <div className="city-pick-label">{tn('cityPick.now')}</div>
            <div className="city-pick-card">
              <CityRow city={CITIES[city]} current onPick={pick} />
            </div>

            <button type="button" className="city-pick-near tap-scale" onClick={findNearest} disabled={nearest?.state === 'busy'}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                <circle cx="12" cy="12" r="6" />
                <circle cx="12" cy="12" r="2" fill="currentColor" />
              </svg>
              {nearest?.state === 'busy' ? tn('cityPick.nearBusy') : tn('cityPick.near')}
            </button>
            {nearest?.state === 'fail' && <div className="city-pick-note">{tn('cityPick.nearFail')}</div>}
            {nearest?.state === 'done' && (
              <div className="city-pick-card city-pick-card--near">
                <CityRow
                  city={CITIES[nearest.city]}
                  current={nearest.city === city}
                  onPick={pick}
                  note={tn('cityPick.nearKm', { km: Math.max(1, Math.round(nearest.km)) })}
                />
              </div>
            )}

            <div className="city-pick-label">{tn('cityPick.all', { count: total })}</div>
          </>
        )}

        {q && found > 0 && <div className="city-pick-label">{tn('cityPick.found', { count: found })}</div>}

        {shown.map((country) => (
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

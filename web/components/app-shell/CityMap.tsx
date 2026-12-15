'use client'

import 'mapbox-gl/dist/mapbox-gl.css'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Map as MapboxMap, Marker } from 'mapbox-gl'
import type { CityId, CityInfo, CountryId } from '@/lib/data/city'
import { Flag } from '@/components/app-shell/Flag'
import { tn } from '@/lib/i18n/runtime'
import type { TKey } from '@/lib/i18n/core'
import { applyCurrentLightPreset } from '@/lib/mapbox/lightPreset'
import { cityWaterNote } from '@/lib/data/cityWaterNote'
import { markCityArrived, preloadCity } from '@/lib/map/cityArrival'

// The map on the city picker (14.12.2026): the game's own Mapbox style as a globe, the countries where RANGE plays
// as bubbles (flag + number of cities), their cities as dots. Zoomed out — countries; tap one (or its row in the
// list) and the map flies to it and shows its cities; zoomed in past CITY_ZOOM every city is a dot. A tap on a dot
// hands the city to the screen, which shows it under the map. With a search the map shows the cities found.
// No sectors here: one light map, built on open and removed on close (the game map may be alive under it, and weak
// iPhones are short on memory), 3D and points of interest off, zoom capped at the level of a whole city.
// The choice is made on the map itself (14.12.2026, the owner: «нажал на карте — и там выбрать»): a tapped dot gets
// a card right above it with the city, its water and one button. With `dive` (the profile's «Город») the button
// flies the map down into the city, tilting, and only then hands it over — the game map opens on that city.

const MAPBOX_STYLE_URL = process.env.NEXT_PUBLIC_MAPBOX_STYLE!
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!
// Dots for every city from CITY_ZOOM (the owner, 14.12.2026: zoomed out — countries, dots once a country is zoomed
// into); below it only the open country's dots and the player's / picked city. Names from LABEL_ZOOM.
const CITY_ZOOM = 4.3
const LABEL_ZOOM = 5.3

type Country = { id: CountryId; cities: CityInfo[] }

// The full-screen map's first view: the globe a little wider than the screen's short side (a globe's diameter is
// 512·2^zoom/π px), turned to the middle of all the cities — every country at once, nothing small in a corner.
function wideView(cities: CityInfo[], el: HTMLElement): { center: [number, number]; zoom: number } {
  const side = Math.max(240, Math.min(el.clientWidth, el.clientHeight))
  const lng = cities.reduce((s, c) => s + c.center[1], 0) / cities.length
  const lat = cities.reduce((s, c) => s + c.center[0], 0) / cities.length
  return { center: [lng, lat], zoom: Math.log2((side * 1.05 * Math.PI) / 512) }
}
type LngLat = [number, number]

const lngLat = (c: CityInfo): LngLat => [c.center[1], c.center[0]]
function boundsOf(cities: CityInfo[]): [LngLat, LngLat] {
  const lng = cities.map((c) => c.center[1])
  const lat = cities.map((c) => c.center[0])
  return [
    [Math.min(...lng), Math.min(...lat)],
    [Math.max(...lng), Math.max(...lat)],
  ]
}

export function CityMap({
  countries,
  current,
  picked,
  focus,
  only,
  onCountry,
  onCity,
  onClose,
  chooseLabel,
  hereLabel,
  pickedNote,
  dive,
  onChoose,
  overlay,
  className,
  wide,
  pad,
  onFailed,
}: {
  countries: Country[]
  // The player's city (marked as theirs) and the one tapped on the map or chosen (marked as picked).
  current: CityId | null
  picked: CityId | null
  // The country open in the list: the map shows it.
  focus: CountryId | null
  // A search is on: only these cities, and the map fits them.
  only: CityId[] | null
  onCountry: (id: CountryId) => void
  onCity: (id: CityId) => void
  // The card over the picked dot: closed by a tap on the map, its button chooses the city.
  onClose: () => void
  chooseLabel: string
  // Instead of the button, for the player's own city (the profile): «Ты здесь».
  hereLabel?: string
  // The card's second line, when it is not the city's water (e.g. «12 км от тебя»).
  pickedNote?: string
  dive?: boolean
  onChoose: (id: CityId) => void
  // Buttons laid over the map (the profile's «now» chip and «nearest»).
  overlay?: ReactNode
  className?: string
  // The full-screen map of the profile's «Город» (15.12.2026): opens on every country at once, not on the player's
  // city, and keeps `pad` (px) clear of what lies over it (the search bar on top, the country chip below) when it
  // fits countries or the found cities.
  wide?: boolean
  pad?: { top: number; bottom: number }
  // The map could not load (style, token, WebGL): the screen opens its list instead.
  onFailed?: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapboxMap | null>(null)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const [diving, setDiving] = useState(false)
  const popup = useRef<{ el: HTMLElement; marker: Marker } | null>(null)
  const [popupEl, setPopupEl] = useState<HTMLElement | null>(null)
  const [els, setEls] = useState<{ country: Map<CountryId, HTMLElement>; city: Map<CityId, HTMLElement> } | null>(null)
  // What is drawn, recomputed as the map moves: the zoom, and which bubbles and names fit without covering others.
  const [view, setView] = useState<{ zoom: number; bubbles: Set<CountryId>; labels: Set<CityId> }>({ zoom: 0, bubbles: new Set(), labels: new Set() })

  const cities = useMemo(() => countries.flatMap((c) => c.cities), [countries])
  const onlySet = useMemo(() => (only ? new Set(only) : null), [only])
  const fitPad = { top: pad?.top ?? 50, bottom: pad?.bottom ?? 40, left: 56, right: 56 }
  const latest = useRef({ countries, cities, focus, onlySet, picked, current, onClose, wide, fitPad })
  useLayoutEffect(() => {
    latest.current = { countries, cities, focus, onlySet, picked, current, onClose, wide, fitPad }
  })
  useEffect(() => {
    if (failed) onFailed?.()
  }, [failed, onFailed])

  // The bubble of a country stands at the middle of its cities.
  const centreOf = (c: Country): LngLat => [c.cities.reduce((s, x) => s + x.center[1], 0) / c.cities.length, c.cities.reduce((s, x) => s + x.center[0], 0) / c.cities.length]

  // Build the map once.
  useEffect(() => {
    let cancelled = false
    let map: MapboxMap | null = null
    const markers: Marker[] = []
    ;(async () => {
      try {
        const mapboxgl = (await import('mapbox-gl')).default
        if (cancelled || !box.current) return
        const { cities: all, picked: start, current: mine, wide: atAll } = latest.current
        const home = atAll ? start : start ?? mine
        const homeCity = home ? all.find((c) => c.id === home) : null
        map = new mapboxgl.Map({
          container: box.current,
          style: MAPBOX_STYLE_URL,
          accessToken: MAPBOX_TOKEN,
          projection: 'globe',
          ...(homeCity ? { center: lngLat(homeCity), zoom: 3.4 } : atAll ? wideView(all, box.current) : { bounds: boundsOf(all), fitBoundsOptions: { padding: 24 } }),
          minZoom: 0.6,
          maxZoom: 9,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          attributionControl: false,
          maxTileCacheSize: 60,
        } as ConstructorParameters<typeof mapboxgl.Map>[0])
        map.touchZoomRotate.disableRotation()
        map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right')
        mapRef.current = map
        map.on('style.load', () => {
          for (const [k, v] of [['show3dObjects', false], ['showPointOfInterestLabels', false], ['showTransitLabels', false]] as const) {
            try {
              map!.setConfigProperty('basemap', k, v)
            } catch {}
          }
          applyCurrentLightPreset(map)
        })
        map.on('error', (e) => {
          // A style or token that does not load leaves an empty box: the list below still works.
          if (!map?.isStyleLoaded() && /style|token|Unauthorized|Forbidden/i.test(String(e?.error?.message ?? ''))) setFailed(true)
        })

        const country = new Map<CountryId, HTMLElement>()
        const city = new Map<CityId, HTMLElement>()
        for (const c of latest.current.countries) {
          const el = document.createElement('div')
          markers.push(new mapboxgl.Marker({ element: el, anchor: 'center' }).setLngLat(centreOf(c)).addTo(map))
          country.set(c.id, el)
        }
        for (const c of all) {
          const el = document.createElement('div')
          markers.push(new mapboxgl.Marker({ element: el, anchor: 'center' }).setLngLat(lngLat(c)).addTo(map))
          city.set(c.id, el)
        }
        setEls({ country, city })
        // The card over the picked dot: one marker, moved to whichever city is picked.
        const pel = document.createElement('div')
        pel.className = 'city-map-popup-anchor'
        const pm = new mapboxgl.Marker({ element: pel, anchor: 'bottom', offset: [0, -14] }).setLngLat(lngLat(all[0]))
        popup.current = { el: pel, marker: pm }
        setPopupEl(pel)
        markers.push(pm)
        // A tap on the map itself (not on a dot, a bubble or the card) closes the card.
        map.on('click', (e) => {
          // Taps on dots and bubbles bubble up here too: only bare map closes the card.
          if ((e.originalEvent?.target as HTMLElement | null)?.closest?.('.mapboxgl-marker')) return
          latest.current.onClose()
        })

        let frame = 0
        const relayout = () => {
          frame = 0
          if (!map) return
          const { countries: cs, cities: list, focus: f, picked: p, current: me, onlySet: o } = latest.current
          const zoom = map.getZoom()
          // Bubbles: the countries with more cities first; one that would cover a placed one waits for a closer zoom.
          const placed: { x: number; y: number; r: number }[] = []
          const fits = (x: number, y: number, r: number) => placed.every((q) => Math.hypot(q.x - x, q.y - y) > q.r + r)
          const bubbles = new Set<CountryId>()
          // The open country's dots stay uncovered.
          for (const c of list) if (c.country === f || c.id === me || c.id === p) {
            const pt = map.project(lngLat(c))
            placed.push({ x: pt.x, y: pt.y, r: 7 })
          }
          if (zoom < CITY_ZOOM && !o) {
            for (const c of [...cs].sort((a, b) => b.cities.length - a.cities.length)) {
              if (c.id === f) continue
              const pt = map.project(centreOf(c))
              if (fits(pt.x, pt.y, 19)) {
                placed.push({ x: pt.x, y: pt.y, r: 19 })
                bubbles.add(c.id)
              }
            }
          }
          // Names: the picked city and the player's always, the rest when zoomed in far enough and there is room.
          const labels = new Set<CityId>()
          const named: { x: number; y: number }[] = []
          const order = [...list].sort((a, b) => Number(b.id === p) - Number(a.id === p) || Number(b.id === me) - Number(a.id === me))
          for (const c of order) {
            const shown = (zoom >= CITY_ZOOM || c.country === f || c.id === p || c.id === me) && (!o || o.has(c.id))
            if (!shown) continue
            const always = c.id === p || c.id === me
            if (!always && zoom < LABEL_ZOOM && !(o && o.size <= 8)) continue
            const pt = map.project(lngLat(c))
            if (always || named.every((q) => Math.abs(q.x - pt.x) > 70 || Math.abs(q.y - pt.y) > 18)) {
              named.push({ x: pt.x, y: pt.y })
              labels.add(c.id)
            }
          }
          setView({ zoom, bubbles, labels })
        }
        const schedule = () => {
          if (!frame) frame = requestAnimationFrame(relayout)
        }
        map.on('move', schedule)
        // A drag or a pinch by the player (not a flight the screen starts) puts the hint away.
        map.on('load', () => {
          setReady(true)
          schedule()
        })
        map.on('resize', schedule)
        relayoutRef.current = schedule
        schedule()
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
      relayoutRef.current = null
      for (const m of markers) m.remove()
      map?.remove()
      mapRef.current = null
    }
  }, [])

  const relayoutRef = useRef<(() => void) | null>(null)

  // Fly to what the screen shows: the found cities, the open country, the picked city, or back out to all.
  const flyKey = `${only ? 'q:' + only.join(',') : '-'}|${focus ?? ''}`
  const firstFly = useRef(true)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !els) return
    relayoutRef.current?.()
    if (firstFly.current) {
      firstFly.current = false
      if (!focus && !only) return
    }
    // The country opened because its city was just picked on the map: stay on the city.
    const p = latest.current.picked
    if (!only && focus && p && cities.find((c) => c.id === p)?.country === focus) return
    if (!only && !focus && latest.current.wide && box.current) return void map.flyTo({ ...wideView(cities, box.current), duration: 900 })
    const target = only ? cities.filter((c) => onlySet!.has(c.id)) : focus ? countries.find((c) => c.id === focus)?.cities ?? [] : cities
    if (target.length === 0) return
    if (target.length === 1) map.flyTo({ center: lngLat(target[0]), zoom: 7, duration: 900 })
    else map.fitBounds(boundsOf(target), { padding: latest.current.fitPad, maxZoom: 7, duration: 900 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyKey, els])

  // A city picked on the list (or by search) the map does not show yet: bring it into view.
  useEffect(() => {
    const map = mapRef.current
    const pop = popup.current
    if (!map || !pop) return
    const c = picked ? latest.current.cities.find((x) => x.id === picked) : null
    if (!c) {
      pop.marker.remove()
      relayoutRef.current?.()
      return
    }
    pop.marker.setLngLat(lngLat(c)).addTo(map)
    // The dot a little below the middle, so the card above it fits.
    map.easeTo({ center: lngLat(c), zoom: Math.max(map.getZoom(), 5.2), offset: [0, 55], duration: 700 })
    relayoutRef.current?.()
  }, [picked, els])

  // The chosen city: down into it (tilted, like landing), then the screen moves on. Without `dive`, or with less
  // motion asked for, at once.
  const chose = useRef(false)
  const choose = (id: CityId) => {
    const map = mapRef.current
    const c = cities.find((x) => x.id === id)
    if (!dive || !map || !c || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return onChoose(id)
    if (chose.current) return
    chose.current = true
    setDiving(true)
    // The game map under this screen stands on the city now, so its tiles are there when it shows.
    preloadCity(id)
    // The map opens from its box to the whole screen while it flies, so it ends where the game map is: same size, same
    // view. The canvas takes the whole screen at once (one resize, the picture kept in place under the box) and is
    // uncovered by a clip from the box outwards: no redraw per frame, no flash.
    const el = box.current!
    const r = el.getBoundingClientRect()
    const W = window.innerWidth
    const H = window.innerHeight
    const inset = (t: number, rgt: number, b: number, l: number, rad: number) => `inset(${t}px ${rgt}px ${b}px ${l}px round ${rad}px)`
    Object.assign(el.style, { position: 'fixed', inset: '0', width: '100vw', height: '100dvh', zIndex: '60', clipPath: inset(r.top, W - r.right, H - r.bottom, r.left, 18) })
    map.resize()
    map.panBy([W / 2 - (r.left + r.width / 2), H / 2 - (r.top + r.height / 2)], { animate: false })
    void el.offsetWidth
    el.style.transition = 'clip-path .75s cubic-bezier(.65,0,.35,1)'
    el.style.clipPath = inset(0, 0, 0, 0, 0)
    let done = false
    const finish = () => {
      if (done) return
      done = true
      markCityArrived()
      onChoose(id)
    }
    // Down to exactly the game map's first view of the city (its Leaflet zoom is one more than mapbox's), flat like
    // it; the screens then cross-fade between two identical pictures.
    map.setMaxZoom(16)
    map.flyTo({ center: lngLat(c), zoom: c.zoom - 1, pitch: 0, duration: 1700, curve: 1.6, essential: true })
    map.once('moveend', () => setTimeout(finish, 120))
    setTimeout(finish, 2800)
  }

  // The screen stays mounted a while after it closes: once the city has changed, undo the dive, so a reopened
  // screen shows the map flat at country level again with the button working.
  useEffect(() => {
    const map = mapRef.current
    if (!chose.current || !map) return
    // After the screens have cross-faded (.3s), not under the player's eyes.
    const timer = setTimeout(() => {
      chose.current = false
      setDiving(false)
      const el = box.current
      if (el) el.removeAttribute('style')
      map.resize()
      map.setMaxZoom(9)
      const c = current ? latest.current.cities.find((x) => x.id === current) : null
      if (latest.current.wide && el) map.jumpTo({ pitch: 0, ...wideView(latest.current.cities, el) })
      else map.jumpTo({ pitch: 0, ...(c ? { center: lngLat(c), zoom: 3.4 } : {}) })
    }, 500)
    return () => clearTimeout(timer)
  }, [current])

  if (failed) return null

  const cityShown = (c: CityInfo) => (onlySet ? onlySet.has(c.id) : view.zoom >= CITY_ZOOM || c.country === focus || c.id === current || c.id === picked)

  return (
    <div className={`city-map${ready ? ' ready' : ''}${diving ? ' diving' : ''}${className ? ` ${className}` : ''}`}>
      <div ref={box} className="city-map-canvas" />
      {ready && !diving && overlay}
      {!ready ? (
        <div className="city-map-hint">{tn('cityPick.mapLoading')}</div>
      ) : (
        view.zoom < CITY_ZOOM && !focus && !only && <div className="city-map-hint">{tn('cityPick.mapHint')}</div>
      )}
      {els &&
        countries.map((c) =>
          createPortal(
            view.bubbles.has(c.id) ? (
              <button
                type="button"
                className={`city-map-country${c.cities.some((x) => x.id === current) ? ' mine' : ''}`}
                onClick={() => onCountry(c.id)}
                aria-label={`${tn(`country.${c.id}` as TKey)}: ${tn('country.cities', { count: c.cities.length })}`}
              >
                <Flag country={c.id} height={14} />
                <b>{c.cities.length}</b>
              </button>
            ) : null,
            els.country.get(c.id)!,
            `c-${c.id}`,
          ),
        )}
      {els &&
        cities.map((c) => {
          const el = els.city.get(c.id)!
          const on = cityShown(c)
          const state = c.id === picked ? ' picked' : c.id === current ? ' mine' : ''
          el.style.zIndex = c.id === picked ? '3' : c.id === current ? '2' : '1'
          return createPortal(
            on ? (
              <button type="button" className={`city-map-city${state}`} onClick={() => onCity(c.id)} aria-label={c.name}>
                <span className="city-map-dot" />
                {view.labels.has(c.id) && <span className="city-map-name">{c.name}</span>}
              </button>
            ) : null,
            el,
            `t-${c.id}`,
          )
        })}
      {popupEl &&
        picked &&
        !diving &&
        createPortal(
          (() => {
            const c = cities.find((x) => x.id === picked)
            if (!c) return null
            const here = c.id === current && hereLabel
            return (
              <div className="city-map-popup" key={c.id} onClick={(e) => e.stopPropagation()}>
                <button type="button" className="city-map-popup-x" onClick={onClose} aria-label={tn('common.close')}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
                <div className="city-map-popup-name">
                  <Flag country={c.country} height={13} />
                  <span>{c.name}</span>
                </div>
                <div className="city-map-popup-sub">{pickedNote ?? cityWaterNote(c)}</div>
                {here ? (
                  <div className="city-map-popup-here">{hereLabel}</div>
                ) : (
                  <button type="button" className="city-map-popup-go tap-scale" onClick={() => choose(c.id)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    {chooseLabel}
                  </button>
                )}
              </div>
            )
          })(),
          popupEl,
        )}
    </div>
  )
}


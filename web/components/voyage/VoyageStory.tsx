'use client'

import 'mapbox-gl/dist/mapbox-gl.css'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Map as MapboxMap } from 'mapbox-gl'
import { CITIES, type CityId } from '@/lib/data/city'
import { Flag } from '@/components/app-shell/Flag'
import { FramedCrest } from '@/components/clan2/ClanItems'
import { resolveCrest } from '@/lib/data/clanCrests'
import { tn, tnd } from '@/lib/i18n/runtime'
import { fmtKm as fmt, monthText } from '@/lib/voyage/text'
import { passedPorts, portLngLat, homeIndex, positionOf, stampsOf, trailPath } from '@/lib/voyage/route'
import { PLACE_TROPHIES, NEW_COUNTRY_TROPHIES, type RankedClan } from '@/lib/voyage/rules'

// «История месяца» Кругосветки (демо 17.12.2026): сторис из пяти слайдов для своего клана — км за месяц, путь на
// глобусе, пройденные города и новые страны, место в лиге и награды, что дальше. Показывается один раз при первом
// заходе в Кругосветку после итогов месяца; кто долго не заходил — видит только последний месяц.

export type MonthStory = {
  clan: RankedClan // итог месяца: место в лиге месяца и в мире, приз
  month: number // 0 — январь
  overtook: string[] // кого обогнали за месяц
}

const SLIDE_MS = 6000
const city = (id: CityId) => CITIES[id].name
const countryOf = (id: CityId) => CITIES[id].country

export function VoyageStory({ story, onClose }: { story: MonthStory; onClose: () => void }) {
  const { clan: c, month: monthIdx, overtook } = story
  const start = c.totalKm - c.monthKm
  const cities = passedPorts(c.city, c.totalKm).slice(passedPorts(c.city, start).length)
  const before = new Set(stampsOf(c.city, start))
  const newCountries = stampsOf(c.city, c.totalKm).filter((x) => !before.has(x))
  const pos = positionOf(c.city, c.totalKm)
  const color = resolveCrest(c.crest).primary
  const month = monthText(monthIdx, 'monthsIn')

  const SLIDES = 5
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const t0 = useRef(performance.now())
  const [k, setK] = useState(0) // доля текущего слайда для полосок
  useEffect(() => {
    t0.current = performance.now()
    setK(0)
  }, [i])
  useEffect(() => {
    if (paused) return
    let raf = 0
    const tick = (now: number) => {
      const v = (now - t0.current) / SLIDE_MS
      if (v >= 1) {
        if (i < SLIDES - 1) setI(i + 1)
        else setK(1)
        return
      }
      setK(v)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [i, paused])

  const go = (d: number) => setI((v) => Math.max(0, Math.min(SLIDES - 1, v + d)))

  return (
    <div className="vs-root" style={{ '--clan': color } as CSSProperties} role="dialog" aria-label={tn('voyage.storyAria', { month })}>
      <div className="vs-bars">
        {Array.from({ length: SLIDES }, (_, n) => (
          <span key={n}>
            <i style={{ transform: `scaleX(${n < i ? 1 : n > i ? 0 : k})` }} />
          </span>
        ))}
      </div>
      <div className="vs-head">
        <FramedCrest crest={c.crest} frame={c.frame} size={30} />
        <div className="vs-head-t">
          <b>{c.name}</b>
          <span>{tn('voyage.storyHead', { month })}</span>
        </div>
        <button type="button" className="vs-x" onClick={onClose} aria-label={tn('voyage.close')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div
        className="vs-stage"
        onPointerDown={() => setPaused(true)}
        onPointerUp={(e) => {
          setPaused(false)
          t0.current = performance.now() - k * SLIDE_MS
          const r = e.currentTarget.getBoundingClientRect()
          go(e.clientX - r.left < r.width * 0.3 ? -1 : 1)
        }}
        onPointerCancel={() => setPaused(false)}
      >
        {i === 0 && (
          <section key="s0" className="vs-slide vs-intro">
            <span className="vs-kicker">{tn('voyage.yourClanFor', { month })}</span>
            <div className="vs-crest">
              <FramedCrest crest={c.crest} frame={c.frame} size={112} shine />
            </div>
            <h2>{c.name}</h2>
            <div className="vs-big">
              +{fmt(c.monthKm)}
              <small>{tn('voyage.kmUnit')}</small>
            </div>
            <p className="vs-sub">{tn('voyage.totalSince', { km: fmt(c.totalKm) })}</p>
          </section>
        )}

        {i === 1 && (
          <section key="s1" className="vs-slide vs-map">
            <span className="vs-kicker">{tn('voyage.pathFor', { month })}</span>
            <StoryGlobe home={c.city} from={start} to={c.totalKm} color={color} />
            <div className="vs-route">
              <span>
                <Flag country={countryOf(positionOf(c.city, start).last)} height={11} />
                {start > 0 ? city(positionOf(c.city, start).last) : city(c.city)}
              </span>
              <svg width="28" height="10" viewBox="0 0 28 10" aria-hidden>
                <path d="M0 5h24M20 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>
                <Flag country={countryOf(pos.last)} height={11} />
                {city(pos.last)}
              </span>
            </div>
          </section>
        )}

        {i === 2 && (
          <section key="s2" className="vs-slide vs-cities">
            <span className="vs-kicker">{tn('voyage.passedFor', { month })}</span>
            <div className="vs-big">
              {cities.length}
              <small>{tn('voyage.citiesWord', { count: cities.length })}</small>
            </div>
            <ol>
              {cities.slice(-6).map((id, n) => (
                <li key={`${id}-${n}`} style={{ '--d': `${n * 120}ms` } as CSSProperties}>
                  <Flag country={countryOf(id)} height={13} />
                  {city(id)}
                </li>
              ))}
            </ol>
            {cities.length > 6 && <p className="vs-sub">{tn('voyage.earlier', { n: cities.length - 6 })}</p>}
            {newCountries.length > 0 && (
              <div className="vs-country">
                {newCountries.map((cc) => (
                  <Flag key={cc} country={cc} height={22} />
                ))}
                <span>
                  {newCountries.length === 1 ? tn('voyage.newCountryOne', { name: tnd(`country.${newCountries[0]}`) }) : tn('voyage.newCountriesN', { n: newCountries.length })}
                  <b>{tn('voyage.trophiesClan', { n: NEW_COUNTRY_TROPHIES * newCountries.length })}</b>
                </span>
              </div>
            )}
          </section>
        )}

        {i === 3 && (
          <section key="s3" className="vs-slide vs-rank">
            <span className="vs-kicker">{tn('voyage.monthResult')}</span>
            <div className="vs-place" style={{ '--lg': c.group.color } as CSSProperties}>
              <b>{c.groupPlace}</b>
              <span>
                {tn('voyage.placeInLeague')}
                <i>{c.group.label}</i>
              </span>
            </div>
            <p className="vs-sub">{tn('voyage.worldPlace', { n: c.worldPlace })}</p>
            {c.prize > 0 ? (
              <div className="vs-prizes">
                <div>
                  <b>+{c.prize}</b>
                  <span>{tn('voyage.trophiesToClan')}</span>
                </div>
                {c.groupPlace === 1 && (
                  <div>
                    <b>{tn('voyage.frame')}</b>
                    <span>{tn('voyage.frameMonth')}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="vs-sub">{tn('voyage.noPrize', { list: PLACE_TROPHIES.join(' / +') })}</p>
            )}
            {overtook.length > 0 && (
              <div className="vs-over">
                <span>{tn('voyage.overtook')}</span>
                <div>
                  {overtook.map((n) => (
                    <b key={n}>{n}</b>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {i === 4 && (
          <section key="s4" className="vs-slide vs-next">
            <span className="vs-kicker">{tn('voyage.next')}</span>
            <h2>
              <Flag country={countryOf(pos.next)} height={22} />
              {city(pos.next)}
            </h2>
            <p className="vs-sub">{tn('voyage.nextSub', { km: fmt(pos.toNext) })}</p>
            <div className="vs-actions" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
              <button type="button" className="vs-ghost" onClick={onClose}>
                {tn('voyage.toVoyage')}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

// Глобус слайда: путь месяца прорисовывается от старой точки до новой.
function StoryGlobe({ home, from, to, color }: { home: CityId; from: number; to: number; color: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let map: MapboxMap | null = null
    let cancelled = false
    let raf = 0
    ;(async () => {
      const mapboxgl = (await import('mapbox-gl')).default
      if (cancelled || !box.current) return
      const line = trailPath(home, from, to)
      const all = line.length > 1 ? line : [portLngLat(homeIndex(home))]
      const lng = all.map((q) => q[0])
      const lat = all.map((q) => q[1])
      map = new mapboxgl.Map({
        container: box.current,
        style: process.env.NEXT_PUBLIC_MAPBOX_STYLE!,
        accessToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN!,
        projection: 'globe',
        interactive: false,
        attributionControl: false,
        bounds: [
          [Math.min(...lng), Math.min(...lat)],
          [Math.max(...lng), Math.max(...lat)],
        ],
        fitBoundsOptions: { padding: 60, maxZoom: 6 },
      } as ConstructorParameters<typeof mapboxgl.Map>[0])
      const m = map
      m.on('style.load', () => {
        for (const [key, v] of [['show3dObjects', false], ['showPointOfInterestLabels', false], ['showTransitLabels', false], ['showRoadLabels', false], ['lightPreset', 'night']] as const) {
          try {
            m.setConfigProperty('basemap', key, v)
          } catch {}
        }
        m.setFog({ color: 'rgb(14,22,44)', 'high-color': 'rgb(28,64,160)', 'horizon-blend': 0.06, 'space-color': 'rgb(5,7,16)', 'star-intensity': 0.7 })
        // Линия грузится один раз; прорисовка — line-trim-offset (без пересчёта геометрии на каждом кадре).
        m.addSource('p', { type: 'geojson', lineMetrics: true, data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line.length > 1 ? line : [all[0], all[0]] } } })
        m.addLayer({ id: 'glow', type: 'line', source: 'p', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': color, 'line-opacity': 0.5, 'line-width': 14, 'line-blur': 8 } })
        m.addLayer({ id: 'line', type: 'line', source: 'p', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': color, 'line-width': 4.5 } })
        m.addLayer({ id: 'core', type: 'line', source: 'p', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': '#fff', 'line-opacity': 0.85, 'line-width': 1.4 } })
        const trim = (e: number) => {
          for (const id of ['glow', 'line', 'core']) m.setPaintProperty(id, 'line-trim-offset', [Math.min(0.9999, Math.max(e, 0.0001)), 1])
        }
        trim(0)
        const t0 = performance.now()
        const step = (now: number) => {
          const v = Math.min(1, (now - t0 - 500) / 2400)
          const e = v <= 0 ? 0 : v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2
          trim(e)
          if (v < 1 && !cancelled) raf = requestAnimationFrame(step)
        }
        raf = requestAnimationFrame(step)
      })
    })()
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      map?.remove()
    }
  }, [home, from, to, color])
  return <div ref={box} className="vs-globe" />
}

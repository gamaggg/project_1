'use client'

import 'mapbox-gl/dist/mapbox-gl.css'
import '@/app/voyage.css'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { GeoJSONSource, Map as MapboxMap, Marker } from 'mapbox-gl'
import { CITIES, type CityId } from '@/lib/data/city'
import { Flag } from '@/components/app-shell/Flag'
import { FramedCrest } from '@/components/clan2/ClanItems'
import { VoyageMedal } from '@/components/voyage/VoyageMedals'
import { resolveCrest } from '@/lib/data/clanCrests'
import { tn, tnd } from '@/lib/i18n/runtime'
import { fmtKm as fmt, monthText } from '@/lib/voyage/text'
import { LEAGUES } from '@/lib/data/clanLevels'
import { portLngLat, positionOf, portsAhead, ringPath, stampCountry, stampsOf, trailPath, homeIndex, passedPorts, VOYAGE_PORTS, type LngLat } from '@/lib/voyage/route'
import { KM_PER_METER, LAP_TROPHIES, PLACE_TROPHIES, NEW_COUNTRY_TROPHIES, rankCities, rankClans, type RankedClan, type VoyageClan } from '@/lib/voyage/rules'

// «Кругосветка» — мировая битва кланов за месяц (черновик 17.12.2026, только демо /voyage-preview).
// Глобус Mapbox в стиле игры: пунктир общего круга через все города игры, у каждого клана свой след от родного города
// (весь пройденный путь бледно, путь этого месяца ярко и со свечением) и лодка с гербом на конце. Снизу панель:
// свой клан (км за месяц, место, следующий порт, «паспорт» стран), «Кланы мира» по лигам, «Города», «Награды».
// При открытии глобус поворачивается и летит к своему клану, а следы месяца «доплывают» от начала месяца до сейчас.

const MAPBOX_STYLE_URL = process.env.NEXT_PUBLIC_MAPBOX_STYLE!
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!

export type VoyageData = {
  month: number // 0 — январь
  daysLeft: number
  clans: VoyageClan[]
  myClanId: number | null
}

// Глобус целится в видимую часть над панелью (панель закрывает 44% экрана снизу).
const sheetPad = (el?: HTMLElement | null, top = 70) => ({ top, bottom: Math.round((el?.clientHeight || window.innerHeight) * 0.4), left: 0, right: 0 })

type Tab = 'me' | 'rating' | 'prizes'

// Сколько видно свёрнутой панели: полоска со своим кланом.
const MINI_PEEK = 92

const colorOf = (c: VoyageClan) => resolveCrest(c.crest).primary
const cityName = (id: CityId) => CITIES[id].name

// Светлый цвет герба (белый, жёлтый) на ночном глобусе не виден как след — берём второй цвет, если первый слишком тёмный.
function trailColor(c: VoyageClan): string {
  const cr = resolveCrest(c.crest)
  const lum = (hex: string) => {
    const h = hex.replace('#', '')
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  if (lum(cr.primary) < 0.12) return lum(cr.secondary) > 0.85 ? '#FC5200' : cr.secondary
  return cr.primary
}

// embedded: экран живёт под общей шапкой «Битва кланов» с переключателем «Неделя | Кругосветка» (BattleDemo),
// своя шапка тогда — только месяц, под общей шапкой (topInset — её высота).
// Варианты на выбор (демо): pathStyle — 'line' прямые линии / 'dots' пунктир с точками-остановками;
// Меню — три вкладки: Путь · Рейтинг (Кланы | Города) · Награды (решение владельца 17.12.2026).
export type PathStyle = 'line' | 'dots'
export function WorldVoyage({ data, onClose, onFindClan, lightPreset = 'night', embedded = false, topInset = 0, pathStyle = 'line' }: { data: VoyageData; onClose?: () => void; onFindClan?: () => void; lightPreset?: 'day' | 'dusk' | 'night' | 'dawn'; embedded?: boolean; topInset?: number; pathStyle?: PathStyle }) {
  const ranked = useMemo(() => rankClans(data.clans), [data.clans])
  const cities = useMemo(() => rankCities(data.clans), [data.clans])
  const mine = ranked.find((c) => c.id === data.myClanId) ?? null
  // Все кланы на глобусе: кто ещё не плыл, стоит лодкой в своём городе (в день запуска — все).
  const sailing = ranked

  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapboxMap | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [els, setEls] = useState<Map<number, HTMLElement> | null>(null)
  const [homeEls, setHomeEls] = useState<Map<CityId, HTMLElement> | null>(null)
  const [nextEl, setNextEl] = useState<HTMLElement | null>(null)
  // Доля «доплывшего» месяца: при открытии растёт от 0 до 1, следы и лодки движутся вместе с ней.
  const [p, setP] = useState(0)
  const [focus, setFocus] = useState<number | null>(data.myClanId)
  // Выбранный город из «Дальше по пути»: путь до него подсвечен на глобусе, карта показывает его целиком.
  const [plan, setPlan] = useState<{ id: CityId; km: number } | null>(null)
  // Подсказка у месяца: что значит «до итогов N дней».
  // Всплывашка рисуется поверх всего экрана (в .vy-root), иначе её обрезает край панели; at — над строкой.
  const [monthInfo, setMonthInfo] = useState<{ left: number; bottom: number } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!monthInfo) return
    const close = () => setMonthInfo(null)
    const sc = scrollRef.current
    window.addEventListener('pointerdown', close)
    sc?.addEventListener('scroll', close)
    return () => {
      window.removeEventListener('pointerdown', close)
      sc?.removeEventListener('scroll', close)
    }
  }, [monthInfo])
  const monthGen = monthText(data.month, 'monthsGen')
  const monthIn = monthText(data.month, 'monthsIn')
  const daysText = tn('voyage.days', { count: data.daysLeft })
  // Строка в карточке клана: когда итоги месяца; нажатие — что это значит.
  const monthLine = (
    <div className="vy-month-wrap">
      <button
        type="button"
        className="vy-month-line"
        aria-expanded={!!monthInfo}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          const root = rootRef.current?.getBoundingClientRect()
          const r = e.currentTarget.getBoundingClientRect()
          setMonthInfo(monthInfo || !root ? null : { left: Math.max(12, r.left - root.left), bottom: root.bottom - r.top + 8 })
        }}
      >
        {data.daysLeft > 0 ? tn('voyage.resultsIn', { month: monthGen, days: daysText }) : tn('voyage.resultsToday', { month: monthGen })}
        <i aria-hidden>?</i>
      </button>
    </div>
  )
  const [tab, setTab] = useState<Tab>(data.myClanId ? 'me' : 'rating')
  const [league, setLeague] = useState<string | 'all'>('all')
  const [ratingKind, setRatingKind] = useState<'clans' | 'cities'>('clans')
  const padTop = embedded ? topInset + 56 : 70
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const sheetRef = useRef<HTMLElement | null>(null)
  // Панель свёрнута: видна только полоска со своим кланом, глобус целиком.
  const [mini, setMini] = useState(false)
  const miniRef = useRef(mini)
  // Идёт вступительный поворот глобуса: жесты по панели его не прерывают (только палец по самой карте).
  const introRef = useRef(true)
  miniRef.current = mini
  const markersRef = useRef<Map<number, Marker>>(new Map())
  const nextMarker = useRef<Marker | null>(null)

  // Км каждого клана в момент p: путь до начала месяца + доля месяца.
  const kmAt = (c: VoyageClan, t: number) => c.totalKm - c.monthKm + c.monthKm * t

  // Глобус: строится один раз.
  useEffect(() => {
    let cancelled = false
    let map: MapboxMap | null = null
    const markers = markersRef.current
    ;(async () => {
      try {
        const mapboxgl = (await import('mapbox-gl')).default
        if (cancelled || !box.current) return
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        // Открытие: видна вся Земля, свой клан чуть правее центра; одним движением глобус поворачивается справа налево
        // и приближается к своему клану.
        const me = data.clans.find((c) => c.id === data.myClanId) ?? [...data.clans].sort((a, b) => b.monthKm - a.monthKm)[0]
        const target = me ? positionOf(me.city, me.totalKm).at : ([45, 45] as LngLat)
        map = new mapboxgl.Map({
          container: box.current,
          style: MAPBOX_STYLE_URL,
          accessToken: MAPBOX_TOKEN,
          projection: 'globe',
          center: [target[0] - 40, target[1] - 6],
          zoom: 0.75,
          minZoom: 0.6,
          maxZoom: 13,
          attributionControl: false,
          maxTileCacheSize: 60,
        } as ConstructorParameters<typeof mapboxgl.Map>[0])
        map.setPadding(sheetPad(box.current, padTop))
        if (reduce) map.setCenter(target)
        mapRef.current = map
        if (process.env.NODE_ENV !== 'production') (window as unknown as { __vy?: MapboxMap }).__vy = map
        map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'top-left')
        const m = map
        m.on('style.load', () => {
          for (const [k, v] of [['show3dObjects', false], ['showPointOfInterestLabels', false], ['showTransitLabels', false], ['showRoadLabels', false]] as const) {
            try {
              m.setConfigProperty('basemap', k, v)
            } catch {}
          }
          try {
            m.setConfigProperty('basemap', 'lightPreset', lightPreset)
          } catch {}
          // Космос вокруг глобуса: звёзды и синий ореол атмосферы.
          m.setFog({
            color: lightPreset === 'night' ? 'rgb(14,22,44)' : 'rgb(220,232,255)',
            'high-color': lightPreset === 'night' ? 'rgb(28,64,160)' : 'rgb(90,150,255)',
            'horizon-blend': 0.06,
            'space-color': 'rgb(5,7,16)',
            'star-intensity': 0.7,
          })

          m.addSource('ring', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ringPath() } } })
          m.addLayer({ id: 'ring', type: 'line', source: 'ring', layout: { 'line-cap': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': '#ffffff', 'line-opacity': 0.5, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.8, 5, 1.8], 'line-dasharray': [0.2, 2.6] } })
          m.addSource('ports', {
            type: 'geojson',
            data: {
              type: 'FeatureCollection',
              features: VOYAGE_PORTS.map((pt, i) => ({ type: 'Feature', properties: { i }, geometry: { type: 'Point', coordinates: portLngLat(i) } })),
            },
          })
          m.addLayer({ id: 'ports', type: 'circle', source: 'ports', paint: { 'circle-emissive-strength': 1, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.3, 5, 3.4], 'circle-color': '#ffffff', 'circle-opacity': 0.75, 'circle-stroke-width': 0 } })

          m.addSource('trails', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
          m.addLayer({ id: 'trail-past', type: 'line', source: 'trails', filter: ['==', ['get', 'kind'], 'past'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': ['get', 'color'], 'line-opacity': 0.5, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.6, 5, 3] } })
          m.addLayer({ id: 'trail-glow', type: 'line', source: 'trails', filter: ['==', ['get', 'kind'], 'month'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': ['get', 'color'], 'line-opacity': ['case', ['get', 'focus'], 0.55, 0.3], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 7, 5, 16], 'line-blur': ['interpolate', ['linear'], ['zoom'], 1, 5, 5, 10] } })
          m.addLayer({ id: 'trail-month', type: 'line', source: 'trails', filter: ['==', ['get', 'kind'], 'month'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, ['case', ['get', 'focus'], 3.2, 2.2], 5, ['case', ['get', 'focus'], 5.5, 4]] } })
          m.addLayer({ id: 'trail-core', type: 'line', source: 'trails', filter: ['all', ['==', ['get', 'kind'], 'month'], ['get', 'focus']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': '#ffffff', 'line-opacity': 0.8, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.8, 5, 1.6] } })
          if (pathStyle === 'dots') {
            // Пунктир путешественника: след точками, без свечения, в пройденных городах — кружки-остановки.
            m.setPaintProperty('trail-month', 'line-dasharray', [0.1, 2])
            m.setPaintProperty('trail-month', 'line-width', ['interpolate', ['linear'], ['zoom'], 1, ['case', ['get', 'focus'], 3.6, 2.6], 5, ['case', ['get', 'focus'], 6, 4.5]])
            m.setPaintProperty('trail-past', 'line-dasharray', [0.1, 2.4])
            m.setPaintProperty('trail-glow', 'line-opacity', 0)
            m.setPaintProperty('trail-core', 'line-opacity', 0)
            m.addLayer({ id: 'trail-stops', type: 'circle', source: 'trails', filter: ['==', ['get', 'kind'], 'stop'], paint: { 'circle-emissive-strength': 1, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 2.6, 5, 5], 'circle-color': '#0b0d18', 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 1, 1.4, 5, 2.4] } })
          }
          // Путь до выбранного города впереди: яркий пунктир со свечением и точка-город на конце.
          m.addSource('plan', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
          m.addLayer({ id: 'plan-glow', type: 'line', source: 'plan', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': ['get', 'color'], 'line-opacity': 0.45, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 8, 6, 16], 'line-blur': ['interpolate', ['linear'], ['zoom'], 1, 5, 6, 10] } })
          m.addLayer({ id: 'plan-line', type: 'line', source: 'plan', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-emissive-strength': 1, 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2, 6, 3.5], 'line-dasharray': [1.2, 1.4] } })
          m.addLayer({ id: 'plan-stops', type: 'circle', source: 'plan', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-emissive-strength': 1, 'circle-radius': ['case', ['get', 'end'], 6, 3.5], 'circle-color': ['case', ['get', 'end'], '#ffffff', '#0b0d18'], 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 2.5 } })
          setReady(true)

          // Приближение к своему клану, месяц «доплывает» вместе с ним.
          if (reduce) {
            m.jumpTo({ center: target, zoom: 2.05, padding: sheetPad(box.current, padTop) })
            introRef.current = false
            return setP(1)
          }
          m.easeTo({ center: target, zoom: 2.05, padding: sheetPad(box.current, padTop), duration: 2800, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), essential: true })
          m.once('moveend', () => {
            introRef.current = false
            // Панель свернули, пока глобус поворачивался, — подстроить отступ уже после поворота.
            if (miniRef.current) m.easeTo({ padding: { ...sheetPad(box.current, padTop), bottom: MINI_PEEK + 20 }, duration: 450, essential: true })
          })
          const t0 = performance.now()
          const step = (now: number) => {
            const k = Math.min(1, (now - t0) / 1800)
            setP(1 - Math.pow(1 - k, 3))
            if (k < 1 && !cancelled) requestAnimationFrame(step)
          }
          requestAnimationFrame(step)
        })
        m.on('error', (e) => {
          if (!m.isStyleLoaded() && /style|token|Unauthorized|Forbidden/i.test(String(e?.error?.message ?? ''))) setFailed(true)
        })

        // Лодки — HTML-метки (React рисует в них через портал), по одной на клан. Кто ещё не плыл, стоит в своём городе.
        // Близкие на экране собираются в один значок с числом (regroup), стоящие в одной точке при сильном
        // приближении раздвигаются веером.
        const els = new Map<number, HTMLElement>()
        for (const c of data.clans) {
          const el = document.createElement('div')
          el.className = 'vy-boat-anchor'
          const mk = new mapboxgl.Marker({ element: el, anchor: 'center' }).setLngLat(positionOf(c.city, c.totalKm - c.monthKm).at).addTo(m)
          markers.set(c.id, mk)
          els.set(c.id, el)
        }
        setEls(els)
        m.on('move', () => scheduleRef.current())
        // Родные города кланов — маленькие флажки-якоря.
        const homes = new Map<CityId, HTMLElement>()
        for (const city of new Set(data.clans.map((c) => c.city))) {
          const el = document.createElement('div')
          new mapboxgl.Marker({ element: el, anchor: 'bottom' }).setLngLat(portLngLat(homeIndex(city))).addTo(m)
          homes.set(city, el)
        }
        setHomeEls(homes)
        // Следующий порт своего клана — подпись «до Казани 122 км».
        const nel = document.createElement('div')
        nextMarker.current = new mapboxgl.Marker({ element: nel, anchor: 'bottom', offset: [0, -6] }).setLngLat([0, 0])
        setNextEl(nel)
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
      for (const mk of markers.values()) mk.remove()
      markers.clear()
      nextMarker.current?.remove()
      map?.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Следы и лодки при каждом шаге «доплывания» и при смене выбранного клана.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const src = map.getSource('trails') as GeoJSONSource | undefined
    if (!src) return
    const features: GeoJSON.Feature[] = []
    for (const c of data.clans) {
      if (c.totalKm <= 0) continue
      const color = trailColor(c)
      const start = c.totalKm - c.monthKm
      const now = kmAt(c, p)
      const past = trailPath(c.city, 0, start)
      const month = trailPath(c.city, start, now)
      if (past.length > 1) features.push({ type: 'Feature', properties: { kind: 'past', color }, geometry: { type: 'LineString', coordinates: past } })
      if (month.length > 1) features.push({ type: 'Feature', properties: { kind: 'month', color, focus: c.id === focus }, geometry: { type: 'LineString', coordinates: month } })
      if (pathStyle === 'dots')
        for (const id of [c.city, ...passedPorts(c.city, now)])
          features.push({ type: 'Feature', properties: { kind: 'stop', color }, geometry: { type: 'Point', coordinates: portLngLat(homeIndex(id)) } })
      markersRef.current.get(c.id)?.setLngLat(positionOf(c.city, now).at)
    }
    // Выбранный клан рисуется поверх остальных.
    features.sort((a, b) => Number(!!a.properties?.focus) - Number(!!b.properties?.focus))
    src.setData({ type: 'FeatureCollection', features })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, focus, ready])

  // Путь до выбранного города: рисуем и показываем целиком над панелью.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const src = map.getSource('plan') as GeoJSONSource | undefined
    if (!src) return
    const me = ranked.find((c) => c.id === data.myClanId)
    if (!plan || !me) return void src.setData({ type: 'FeatureCollection', features: [] })
    const color = trailColor(me)
    const line = trailPath(me.city, me.totalKm, me.totalKm + plan.km)
    const stops = portsAhead(me.city, me.totalKm, 40).filter((a) => a.km <= plan.km)
    src.setData({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: line } },
        ...stops.map((a) => ({ type: 'Feature' as const, properties: { color, end: a.id === plan.id }, geometry: { type: 'Point' as const, coordinates: portLngLat(homeIndex(a.id)) } })),
      ],
    })
    if (mini) setMini(false)
    const lng = line.map((q) => q[0])
    const lat = line.map((q) => q[1])
    const pad = sheetPad(box.current, padTop)
    map.fitBounds([[Math.min(...lng), Math.min(...lat)], [Math.max(...lng), Math.max(...lat)]], { padding: { top: pad.top + 50, bottom: pad.bottom + 40, left: 40, right: 170 }, maxZoom: 9, duration: 1000, essential: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, ready])

  // Подпись следующего порта — у выбранного клана, когда месяц «доплыл».
  const focusClan = ranked.find((c) => c.id === focus) ?? null
  const focusPos = focusClan ? positionOf(focusClan.city, focusClan.totalKm) : null
  useEffect(() => {
    const map = mapRef.current
    const mk = nextMarker.current
    if (!map || !mk) return
    if (plan) return void mk.setLngLat(portLngLat(homeIndex(plan.id))).addTo(map)
    // Порт ближе 200 км прячется под лодкой — тогда подпись только в карточке.
    if (!focusPos || p < 1 || focusPos.toNext < 200) return void mk.remove()
    const i = VOYAGE_PORTS.findIndex((x) => x.id === focusPos.next)
    mk.setLngLat(portLngLat(i)).addTo(map)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, p >= 1, ready, plan])

  // Группы лодок: ведущий клан → все кланы группы (ведущий — выбранный, свой, потом лучший по месту).
  const [groups, setGroups] = useState<Map<number, number[]>>(new Map())
  const groupSig = useRef('')
  const regroupRaf = useRef(0)
  const regroup = () => {
    regroupRaf.current = 0
    const map = mapRef.current
    if (!map) return
    const zoom = map.getZoom()
    const marks = markersRef.current
    // Стоящие в одной точке (0 км, один город): с 7-го приближения — веером, иначе в одной точке.
    const stacks = new Map<string, number[]>()
    for (const c of data.clans) if (c.totalKm <= 0) stacks.set(c.city, [...(stacks.get(c.city) ?? []), c.id])
    const order = [...ranked].sort((a, b) => Number(b.id === focus) - Number(a.id === focus) || Number(b.id === data.myClanId) - Number(a.id === data.myClanId) || a.worldPlace - b.worldPlace)
    const pts: { id: number; x: number; y: number }[] = []
    for (const c of order) {
      const mk = marks.get(c.id)
      if (!mk) continue
      const same = c.totalKm <= 0 ? stacks.get(c.city) ?? [] : []
      const i = same.indexOf(c.id)
      const r = zoom >= 7 && same.length > 1 ? 16 + 8 * same.length : 0
      const off: [number, number] = r ? [Math.round(Math.cos((i / same.length) * Math.PI * 2 - Math.PI / 2) * r), Math.round(Math.sin((i / same.length) * Math.PI * 2 - Math.PI / 2) * r)] : [0, 0]
      const cur = mk.getOffset()
      if (cur.x !== off[0] || cur.y !== off[1]) mk.setOffset(off)
      const pt = map.project(mk.getLngLat())
      pts.push({ id: c.id, x: pt.x + off[0], y: pt.y + off[1] })
    }
    const out = new Map<number, number[]>()
    const leaders: { id: number; x: number; y: number }[] = []
    for (const q of pts) {
      // Выбранный клан никогда не прячется в группу: он всегда виден со своим названием.
      if (q.id === focus) {
        out.set(q.id, [q.id])
        continue
      }
      const l = leaders.find((L) => Math.hypot(L.x - q.x, L.y - q.y) < 30)
      if (l) out.get(l.id)!.push(q.id)
      else {
        leaders.push(q)
        out.set(q.id, [q.id])
      }
    }
    const sig = [...out.values()].map((g) => g.join(',')).join('|')
    if (sig !== groupSig.current) {
      groupSig.current = sig
      setGroups(out)
    }
  }
  // Свежая regroup на каждом рендере (выбранный клан меняется), слушатель карты зовёт её через ref.
  const regroupRef = useRef(regroup)
  regroupRef.current = regroup
  const scheduleRegroup = () => {
    if (!regroupRaf.current) regroupRaf.current = requestAnimationFrame(() => regroupRef.current())
  }
  const scheduleRef = useRef(scheduleRegroup)
  scheduleRef.current = scheduleRegroup
  useEffect(() => {
    if (ready) scheduleRegroup()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, focus, p])

  // Нажатие на группу — приблизить так, чтобы её кланы разошлись.
  const openGroup = (ids: number[]) => {
    setPlan(null)
    const map = mapRef.current
    if (!map) return
    const pts = ids.map((id) => markersRef.current.get(id)?.getLngLat()).filter(Boolean) as { lng: number; lat: number }[]
    const lng = pts.map((q) => q.lng)
    const lat = pts.map((q) => q.lat)
    const w = Math.max(...lng) - Math.min(...lng)
    const h = Math.max(...lat) - Math.min(...lat)
    const pad = sheetPad(box.current, padTop)
    if (w < 0.02 && h < 0.02) map.easeTo({ center: [lng[0], lat[0]], zoom: Math.max(map.getZoom() + 2, 8), padding: pad, duration: 800, essential: true })
    else map.fitBounds([[Math.min(...lng), Math.min(...lat)], [Math.max(...lng), Math.max(...lat)]], { padding: { ...pad, top: pad.top + 60, left: 60, right: 60, bottom: pad.bottom + 60 }, maxZoom: 12, duration: 900, essential: true })
  }

  const flyTo = (c: VoyageClan) => {
    setFocus(c.id)
    setPlan(null)
    if (c.id !== data.myClanId) setMini(false)
    const map = mapRef.current
    if (!map) return
    map.easeTo({ center: positionOf(c.city, c.totalKm).at, zoom: Math.max(2.05, map.getZoom()), duration: 700, essential: true, padding: sheetPad(box.current, padTop) })
  }

  // Тень под меню — только когда меню прилипло к верху и под ним прокручивается список.
  const onListScroll = () => {
    const sc = scrollRef.current
    const tabsEl = sc?.querySelector<HTMLElement>('.vy-tabs')
    if (!sc || !tabsEl) return
    const stuck = sc.scrollTop > 0 && tabsEl.getBoundingClientRect().top - sc.getBoundingClientRect().top <= 1
    sc.classList.toggle('stuck', stuck)
    // Карточки уходят под ручку: мягкая тень у края (класс fade на панели, не на списке: смена стиля самого списка
    // посреди жеста обрывает прокрутку на iPhone), пока меню вкладок не прилипло.
    sheetRef.current?.classList.toggle('fade', sc.scrollTop > 0 && !stuck)
  }

  // Смена вкладки или «Кланы | Города»: если список уже прокручен ниже меню, плавно возвращаем к началу новой вкладки.
  const toTabStart = () => {
    const sc = scrollRef.current
    const tabsEl = sc?.querySelector<HTMLElement>('.vy-tabs')
    if (!sc || !tabsEl) return
    const top = sc.scrollTop + tabsEl.getBoundingClientRect().top - sc.getBoundingClientRect().top
    if (sc.scrollTop > top) sc.scrollTo({ top, behavior: 'smooth' })
  }

  // Гонки месяца (лига или объединённые лиги), сверху вниз.
  const races = [...new Map(ranked.map((c) => [c.group.id, c.group])).values()].sort(
    (a, b) => LEAGUES.indexOf(b.leagues[0]) - LEAGUES.indexOf(a.leagues[0]),
  )
  const curGroup = races.find((g) => g.id === league)
  const list = curGroup ? ranked.filter((c) => c.group.id === curGroup.id) : ranked
  const maxKm = Math.max(1, ...ranked.map((c) => c.monthKm))


  // Свайп вниз, когда список у самого верха, — свернуть панель; свёрнутую — свайп вверх или нажатие разворачивает.
  // Пока список можно прокрутить вверх, свайп — это прокрутка, панель не трогаем.
  useEffect(() => {
    const sheet = sheetRef.current
    const scroll = scrollRef.current
    if (!sheet || !scroll) return
    let y0 = 0, dy = 0, t0 = 0, top0 = 0, drag = false, active = false, base = 0
    const start = (y: number) => { y0 = y; dy = 0; t0 = performance.now(); top0 = scroll.scrollTop; drag = false; active = true }
    const move = (y: number, e?: Event) => {
      if (!active) return
      dy = y - y0
      if (!drag) {
        const down = !miniRef.current && dy > 8 && top0 <= 0 && scroll.scrollTop <= 0
        const up = miniRef.current && dy < -8
        if (!down && !up) return
        drag = true
        base = miniRef.current ? sheet.offsetHeight - MINI_PEEK : 0
        y0 = y
        dy = 0
        sheet.style.transition = 'none'
      }
      if (e && e.cancelable) e.preventDefault()
      const max = sheet.offsetHeight - MINI_PEEK
      let t = base + dy
      // Выше раскрытого места панель не тянется: иначе под ней открывался низ глобуса с логотипом Mapbox.
      if (t < 0) t = 0
      if (t > max) t = max + (t - max) * 0.3
      sheet.style.transform = `translateY(${t}px)`
    }
    const end = () => {
      if (!active) return
      active = false
      if (!drag) return
      drag = false
      const v = dy / Math.max(1, performance.now() - t0)
      const toMini = miniRef.current ? !(dy < -40 || v < -0.35) : dy > 70 || v > 0.4
      sheet.style.transition = ''
      sheet.style.transform = ''
      if (!toMini) scroll.scrollTop = 0
      setMini(toMini)
    }
    // Тачпад и колесо: жест вниз двумя пальцами у самого верха списка сворачивает, вверх по свёрнутой — разворачивает.
    // Прокрутка, которая только что докатилась до верха (инерция), не считается — нужен новый жест.
    // Развернул жестом — остаток того же жеста (и его инерция) глотается: панель встаёт на место, список не листается.
    let acc = 0, lastWheel = 0, lastNotTop = 0, swallow = false
    const wheel = (e: WheelEvent) => {
      const now = performance.now()
      const gap = now - lastWheel
      if (gap > 250) acc = 0
      lastWheel = now
      if (swallow) {
        if (gap < 250) { e.preventDefault(); return }
        swallow = false
      }
      if (miniRef.current) {
        if (e.deltaY > 0) {
          acc += e.deltaY
          if (acc > 40) { acc = 0; swallow = true; scroll.scrollTop = 0; setMini(false) }
        }
        e.preventDefault()
        return
      }
      if (scroll.scrollTop > 0) { lastNotTop = now; acc = 0; return }
      if (e.deltaY >= 0 || now - lastNotTop < 400) return
      acc += -e.deltaY
      if (acc > 80) { acc = 0; setMini(true) }
    }
    sheet.addEventListener('wheel', wheel, { passive: false })
    const ts = (e: TouchEvent) => start(e.touches[0].clientY)
    const tm = (e: TouchEvent) => move(e.touches[0].clientY, e)
    const md = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('button, a, select, input')) return; start(e.clientY) }
    const mm = (e: MouseEvent) => move(e.clientY)
    sheet.addEventListener('touchstart', ts, { passive: true })
    sheet.addEventListener('touchmove', tm, { passive: false })
    sheet.addEventListener('touchend', end)
    sheet.addEventListener('touchcancel', end)
    sheet.addEventListener('mousedown', md)
    window.addEventListener('mousemove', mm)
    window.addEventListener('mouseup', end)
    return () => {
      sheet.removeEventListener('wheel', wheel)
      sheet.removeEventListener('touchstart', ts)
      sheet.removeEventListener('touchmove', tm)
      sheet.removeEventListener('touchend', end)
      sheet.removeEventListener('touchcancel', end)
      sheet.removeEventListener('mousedown', md)
      window.removeEventListener('mousemove', mm)
      window.removeEventListener('mouseup', end)
    }
  }, [])

  // Свернул панель — глобус центрируется по всему экрану; развернул — снова над панелью.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    if (mini && scrollRef.current) scrollRef.current.scrollTop = 0
    if (introRef.current) return
    const pad = sheetPad(box.current, padTop)
    map.easeTo({ padding: mini ? { ...pad, bottom: MINI_PEEK + 20 } : pad, duration: 450, essential: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mini])

  return (
    <div className="vy-root" ref={rootRef}>
      {monthInfo && (
        <div className="vy-month-pop" role="dialog" aria-label={tn('voyage.monthResults')} style={{ left: monthInfo.left, bottom: monthInfo.bottom }}>
          <b>{data.daysLeft > 0 ? tn('voyage.resultsInShort', { days: daysText }) : tn('voyage.resultsToday', { month: monthGen })}</b>
          <ul>
            <li>
              <span aria-hidden>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="15" r="5" /><path d="M8.5 11 6 3h4l2 5 2-5h4l-2.5 8" /></svg>
              </span>
              <span>
                {tn('voyage.popPlaces')}
                <em>{tn('voyage.popPlacesSub', { list: PLACE_TROPHIES.join(' / +') })}</em>
              </span>
            </li>
            <li>
              <span aria-hidden>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="3" /><rect x="7.5" y="7.5" width="9" height="9" rx="1.5" /></svg>
              </span>
              <span>
                {tn('voyage.frameTitle')}
                <em>{tn('voyage.popFrameSub')}</em>
              </span>
            </li>
            <li>
              <span aria-hidden>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" /></svg>
              </span>
              <span>
                {tn('voyage.cityMonth')}
                <em>{tn('voyage.popCitySub')}</em>
              </span>
            </li>
          </ul>
          <p>{tn('voyage.popNote')}</p>
        </div>
      )}
      <div ref={box} className={`vy-globe${ready ? ' ready' : ''}`} />
      {!ready && !failed && (
        <div className="vy-loading">
          <span className="vy-loading-ring" />
          {tn('voyage.loading')}
        </div>
      )}
      {failed && <div className="vy-loading">{tn('voyage.failed')}</div>}
      <div className="vy-vignette" aria-hidden />

      {/* Шапка */}
      <header className={`vy-top${embedded ? ' embedded' : ''}`} style={embedded ? { paddingTop: topInset + 8 } : undefined}>
        {!embedded && (
        <>
        <button type="button" className="vy-round tap-scale" onClick={onClose} aria-label={tn('voyage.back')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <div className="vy-switch" role="tablist" aria-label={tn('voyage.battle')}>
          <button type="button" role="tab" aria-selected={false} onClick={onClose}>
            {tn('voyage.week')}
          </button>
          <button type="button" role="tab" aria-selected className="on">
            {tn('voyage.title')}
          </button>
        </div>
        </>
        )}
      </header>

      {/* Лодки, родные города, следующий порт */}
      {els &&
        sailing.map((c) => {
          const el = els.get(c.id)
          if (!el) return null
          const group = groups.get(c.id)
          const hidden = groups.size > 0 && !group
          el.style.display = hidden ? 'none' : ''
          if (hidden) return null
          const many = group && group.length > 1 ? group : null
          const isMine = c.id === data.myClanId
          const isFocus = c.id === focus
          el.style.zIndex = isFocus ? '5' : isMine ? '4' : String(3 - Math.min(2, c.worldPlace))
          return createPortal(
            <button
              type="button"
              className={`vy-boat${isFocus ? ' focus' : ''}${isMine ? ' mine' : ''}`}
              style={{ '--clan': trailColor(c) } as CSSProperties}
              onClick={() => (many ? openGroup(many) : flyTo(c))}
              aria-label={many ? tn('voyage.near', { count: many.length }) : tn('voyage.boatLabel', { name: c.name, km: fmt(c.monthKm) })}
            >
              <span className="vy-boat-wake" aria-hidden />
              <span className="vy-boat-crest">
                <FramedCrest crest={c.crest} frame={c.frame} size={isFocus ? 34 : isMine ? 28 : 22} />
              </span>
              {many ? (
                <span className="vy-boat-count">{many.length}</span>
              ) : isFocus || isMine ? (
                <span className="vy-boat-tag">
                  <span>{c.name}</span>
                  <i>{tn('voyage.km', { km: fmt(kmAt(c, p)) })}</i>
                </span>
              ) : null}
            </button>,
            el,
            `b-${c.id}`,
          )
        })}
      {homeEls &&
        [...homeEls.entries()].map(([city, el]) =>
          createPortal(
            <span className="vy-home">
              <Flag country={CITIES[city].country} height={10} />
              {cityName(city)}
            </span>,
            el,
            `h-${city}`,
          ),
        )}
      {nextEl &&
        focusPos &&
        createPortal(
          <span className="vy-next">
            <span className="vy-next-dot" />
            {plan ? `${cityName(plan.id)} · ${tn('voyage.km', { km: fmt(plan.km) })}` : `${cityName(focusPos.next)} · ${tn('voyage.km', { km: fmt(focusPos.toNext) })}`}
          </span>,
          nextEl,
        )}

      {/* Панель */}
      <section ref={sheetRef} className={`vy-sheet${mini ? ' mini' : ''}`} onClick={() => mini && setMini(false)}>
        <div className="vy-grip vy-grip-in" aria-hidden />
        <div className="vy-scroll" ref={scrollRef} onScroll={onListScroll}>
        {focusClan && focusClan.id !== data.myClanId ? (
          <ClanCard c={focusClan} p={p} total={ranked.length} monthName={monthIn} onClose={() => (mine ? flyTo(mine) : (setFocus(null), setPlan(null)))} />
        ) : (
          mine && <MyClanCard c={mine} p={p} total={ranked.length} monthName={monthIn} monthLine={monthLine} />
        )}
        {!mine && !(focusClan && focusClan.id !== data.myClanId) && (
          <div className="vy-noclan" data-tour="voyage-me">
            <b>{tn('voyage.noClanTitle')}</b>
            <span>{tn('voyage.noClanText')}</span>
            {onFindClan && (
              <button type="button" className="vy-cta tap-scale" onClick={onFindClan}>
                {tn('voyage.findClan')}
              </button>
            )}
            {monthLine}
          </div>
        )}

        {(() => {
          const clansBlock = (
            <>
              <div className="vy-leagues">
                <button type="button" className={!curGroup ? 'on' : ''} onClick={() => setLeague('all')}>
                  {tn('voyage.all')}
                </button>
                {races.map((g) => (
                  <button key={g.id} type="button" className={curGroup?.id === g.id ? 'on' : ''} style={{ '--lg': g.color } as CSSProperties} onClick={() => setLeague(g.id)}>
                    <i />
                    {g.label}
                  </button>
                ))}
              </div>
              <ol className="vy-rows">
                {list.map((c) => (
                  <ClanRow key={c.id} c={c} inLeague={!!curGroup} mine={c.id === data.myClanId} focus={c.id === focus} maxKm={maxKm} p={p} onTap={() => flyTo(c)} />
                ))}
              </ol>
            </>
          )
          const citiesBlock = <CitiesTab rows={cities} p={p} myCity={mine?.city ?? null} hasClan={!!mine} onFindClan={onFindClan} />

          const tabs: [Tab, string][] = [...(mine ? ([['me', tn('voyage.tabRoute')]] as [Tab, string][]) : []), ['rating', tn('voyage.tabRating')], ['prizes', tn('voyage.tabPrizes')]]
          const cur = tabs.some(([id]) => id === tab) ? tab : tabs[0][0]
          return (
            <>
              <nav className="vy-tabs" role="tablist" data-tour="voyage-tabs">
                {tabs.map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={cur === id} className={cur === id ? 'on' : ''} onClick={() => { toTabStart(); setTab(id) }}>
                    {label}
                  </button>
                ))}
              </nav>
              <div className="vy-body">
                {cur === 'me' && mine && (
                  <MyRoute
                    c={mine}
                    picked={plan?.id ?? null}
                    onPick={(a) => {
                      setFocus(mine.id)
                      setPlan(plan?.id === a.id ? null : a)
                    }}
                  />
                )}
                {cur === 'rating' && (
                  <>
                    <div className="vy-seg">
                      <button type="button" className={ratingKind === 'clans' ? 'on' : ''} onClick={() => { toTabStart(); setRatingKind('clans') }}>
                        {tn('voyage.clans')}
                      </button>
                      <button type="button" className={ratingKind === 'cities' ? 'on' : ''} onClick={() => { toTabStart(); setRatingKind('cities') }}>
                        {tn('voyage.cities')}
                      </button>
                    </div>
                    {ratingKind === 'clans' ? clansBlock : citiesBlock}
                  </>
                )}
                {cur === 'prizes' && <PrizesTab crest={mine?.crest ?? ranked[0]?.crest} />}
              </div>
            </>
          )
        })()}
        </div>
      </section>
    </div>
  )
}

function MyClanCard({ c, p, total, monthName, monthLine }: { c: RankedClan; p: number; total: number; monthName: string; monthLine: ReactNode }) {
  const pos = positionOf(c.city, c.totalKm)
  return (
    <div className="vy-mine" data-tour="voyage-me" style={{ '--clan': trailColor(c) } as CSSProperties}>
      <div className="vy-mine-head">
        <FramedCrest crest={c.crest} frame={c.frame} size={44} shine />
        <div className="vy-mine-name">
          <b>{c.name}</b>
          <span>{tn('voyage.placeOf', { place: c.groupPlace, total: c.groupSize })}</span>
          <i className="vy-mine-lg" style={{ color: c.group.color }}>
            {c.group.label}
          </i>
        </div>
        <div className="vy-mine-km">
          <b>{fmt(c.monthKm * p)}</b>
          <span>{tn('voyage.kmFor', { month: monthName })}</span>
        </div>
      </div>
      <div className="vy-mine-next">
        <span>
          {tn('voyage.nextCity')} <b>{cityName(pos.next)}</b>
        </span>
        <em>{tn('voyage.leftKm', { km: fmt(pos.toNext) })}</em>
      </div>
      {monthLine}
    </div>
  )
}

// Чужой клан (нажали на карте или в рейтинге): место, км за месяц и за всё время, где сейчас, сколько стран и кругов.
function ClanCard({ c, p, total, monthName, onClose }: { c: RankedClan; p: number; total: number; monthName: string; onClose: () => void }) {
  const pos = positionOf(c.city, c.totalKm)
  const stamps = stampsOf(c.city, c.totalKm)
  return (
    <div className="vy-mine vy-other" style={{ '--clan': trailColor(c) } as CSSProperties}>
      <div className="vy-mine-head">
        <FramedCrest crest={c.crest} frame={c.frame} size={44} />
        <div className="vy-mine-name">
          <b>{c.name}</b>
          <span>
            <Flag country={CITIES[c.city].country} height={9} /> {cityName(c.city)} · {tn('voyage.players', { count: c.members })}
          </span>
        </div>
        <button type="button" className="vy-other-x" onClick={onClose} aria-label={tn('voyage.backToMine')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="vy-other-stats">
        <div>
          <b>{tn('voyage.placeOrd', { place: c.worldPlace })}</b>
          <span>{tn('voyage.placeFrom', { total })}</span>
        </div>
        <div>
          <b>{fmt(c.monthKm * p)}</b>
          <span>{tn('voyage.kmFor', { month: monthName })}</span>
        </div>
        <div>
          <b>{fmt(c.totalKm)}</b>
          <span>{tn('voyage.kmTotal')}</span>
        </div>
        <div>
          <b>{stamps.length}</b>
          <span>{tn('voyage.countriesWord', { count: stamps.length })}</span>
        </div>
      </div>
      <div className="vy-mine-next">
        <span>
          {c.totalKm > 0 ? (
            <>
              {tn('voyage.goingTo')} <b>{cityName(pos.next)}</b>
            </>
          ) : (
            <>{tn('voyage.notLeft')}</>
          )}
        </span>
        <em>{c.totalKm > 0 ? tn('voyage.leftKm', { km: fmt(pos.toNext) }) : <i style={{ color: c.league.color, fontStyle: 'normal' }}>{c.league.label}</i>}</em>
      </div>
    </div>
  )
}

function MyRoute({ c, picked, onPick }: { c: RankedClan; picked: CityId | null; onPick: (a: { id: CityId; km: number }) => void }) {
  const stamps = stampsOf(c.city, c.totalKm)
  // 5 ближайших городов, «Весь путь дальше» открывает ещё 10.
  const [more, setMore] = useState(false)
  const ahead = portsAhead(c.city, c.totalKm, more ? 15 : 5)
  // Ближайший новый штамп впереди (Крым, Тайвань, Фолкленды — тоже свой штамп).
  const seen = new Set<string>(stamps)
  const nextCountry = portsAhead(c.city, c.totalKm, VOYAGE_PORTS.length).find((a) => {
    const cc = stampCountry(a.id)
    return cc !== null && !seen.has(cc)
  })
  const pos = positionOf(c.city, c.totalKm)
  return (
    <div className="vy-route">
      <p className="vy-lead">{tn('voyage.routeLead', { km: KM_PER_METER })}</p>
      <div className="vy-block">
        <span className="vy-label">{tn('voyage.ahead')}</span>
        <ol className="vy-ahead">
          {ahead.map((a, i) => (
            <li key={a.id}>
              <button type="button" className={`${i === 0 ? 'next' : ''}${picked === a.id ? ' picked' : ''}`} aria-pressed={picked === a.id} onClick={() => onPick(a)}>
                <Flag country={CITIES[a.id].country} height={12} />
                <b>{cityName(a.id)}</b>
                <em>{tn('voyage.km', { km: fmt(a.km) })}</em>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </li>
          ))}
        </ol>
        {more && <span className="vy-hint vy-ahead-end">{tn('voyage.aheadEnd')}</span>}
        {!more && (
          <button type="button" className="vy-ahead-more" onClick={() => setMore(true)}>
            {tn('voyage.aheadMore')}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        )}
      </div>
      <div className="vy-block">
        <span className="vy-label">{tn('voyage.visited')}{pos.laps > 0 ? tn('voyage.laps', { n: pos.laps }) : ''}</span>
        <span className="vy-hint vy-hint-top">{tn('voyage.stampHint', { n: NEW_COUNTRY_TROPHIES })}</span>
        <div className="vy-stamps">
          {stamps.map((s, i) => (
            <span key={s} className="vy-stamp" style={{ '--r': `${((i * 37) % 17) - 8}deg` } as CSSProperties}>
              <Flag country={s} height={14} />
            </span>
          ))}
        </div>
        {nextCountry && (
          <div className="vy-next-country">
            <Flag country={CITIES[nextCountry.id].country} height={12} />
            <span>
              {tn('voyage.nextCountry')} <b>{tnd(`country.${CITIES[nextCountry.id].country}`)}</b>
            </span>
            <em>{tn('voyage.inKm', { km: fmt(nextCountry.km) })}</em>
          </div>
        )}
      </div>
    </div>
  )
}

function ClanRow({ c, inLeague, mine, focus, maxKm, p, onTap }: { c: RankedClan; inLeague: boolean; mine: boolean; focus: boolean; maxKm: number; p: number; onTap: () => void }) {
  const place = inLeague ? c.groupPlace : c.worldPlace
  return (
    <li>
      <button type="button" className={`vy-row${mine ? ' mine' : ''}${focus ? ' focus' : ''}`} onClick={onTap} style={{ '--clan': trailColor(c) } as CSSProperties}>
        <span className={`vy-place p${place}`}>{place}</span>
        <FramedCrest crest={c.crest} frame={c.frame} size={34} />
        <span className="vy-row-name">
          <b>
            {c.name}
            {mine && <em>{tn('voyage.yours')}</em>}
          </b>
          <span>
            <Flag country={CITIES[c.city].country} height={9} />
            {cityName(c.city)}
            {!inLeague && (
              <i className="vy-lg" style={{ '--lg': c.league.color } as CSSProperties}>
                {c.league.label}
              </i>
            )}
          </span>
        </span>
        <span className="vy-row-km">
          <b>{c.monthKm > 0 ? fmt(c.monthKm * p) : '0'}</b>
          <span>{tn('voyage.kmUnit')}</span>
          {c.prize > 0 && inLeague && (
            <em className="vy-row-prize" aria-label={tn('voyage.trophiesPlus', { n: c.prize })}>
              +{c.prize}
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M7 4h10v5a5 5 0 0 1-10 0Z" />
                <path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8" />
              </svg>
            </em>
          )}
        </span>
      </button>
    </li>
  )
}

function CitiesTab({ rows, p, myCity, hasClan, onFindClan }: { rows: ReturnType<typeof rankCities>; p: number; myCity: CityId | null; hasClan: boolean; onFindClan?: () => void }) {
  const max = Math.max(1, ...rows.map((r) => r.km))
  return (
    <>
      <p className="vy-lead">{tn('voyage.citiesLead')}</p>
      <ol className="vy-rows">
        {rows.map((r) => (
          <li key={r.city}>
            <div className={`vy-row city${r.city === myCity ? ' mine' : ''}`}>
              <span className={`vy-place p${r.place}`}>{r.place}</span>
              <span className="vy-city-flag">
                <Flag country={CITIES[r.city].country} height={18} />
              </span>
              <span className="vy-row-name">
                <b>
                  {cityName(r.city)}
                  {r.city === myCity && <em>{tn('voyage.yours')}</em>}
                </b>
                <span>
                  {tn('voyage.clansCount', { count: r.clans })}
                  {r.moving < r.clans ? tn('voyage.onWay', { n: r.moving }) : ''}
                </span>
                <span className="vy-row-bar">
                  <span style={{ width: `${(r.km / max) * 100 * p}%` }} />
                </span>
              </span>
              <span className="vy-row-km">
                <b>{fmt(r.km * p)}</b>
                <span>{tn('voyage.kmUnit')}</span>
              </span>
            </div>
          </li>
        ))}
      </ol>
      {!hasClan && (
        <div className="vy-empty-cities">
          <b>{tn('voyage.noClanCities')}</b>
          <button type="button" className="vy-cta tap-scale" onClick={onFindClan}>
            {tn('voyage.findClan')}
          </button>
        </div>
      )}
    </>
  )
}

// Что дают в Кругосветке — с картинками: рамка на гербе своего клана, медали как в профиле, штамп страны.
function PrizesTab({ crest }: { crest: unknown }) {
  const stamp = (
    <span className="vy-prize-stamp" aria-hidden>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="8.5" strokeDasharray="2.2 2.2" />
        <circle cx="12" cy="12" r="5" />
        <path d="M7 12h10M12 7c-1.6 1.4-1.6 8.6 0 10M12 7c1.6 1.4 1.6 8.6 0 10" strokeWidth="1.3" />
      </svg>
    </span>
  )
  const rows: [React.ReactNode, string, string][] = [
    [<FramedCrest key="f" crest={crest} frame="frame_voyage" size={44} />, tn('voyage.frameTitle'), tn('voyage.prizeFrameText', { list: PLACE_TROPHIES.join(' / +') })],
    [stamp, tn('voyage.newCountry'), tn('voyage.newCountryText', { n: NEW_COUNTRY_TROPHIES })],
    [<VoyageMedal key="l" kind="voyage_lap" size={44} />, tn('voyage.lapMedal'), tn('voyage.lapText', { n: LAP_TROPHIES })],
    [<VoyageMedal key="c" kind="voyage_city_month" size={44} />, tn('voyage.cityMedal'), tn('voyage.cityText')],
  ]
  return (
    <div className="vy-prizes">
      <p className="vy-lead">{tn('voyage.prizesLead')}</p>
      {rows.map(([pic, title, text]) => (
        <div key={title} className="vy-prize">
          <span className="vy-prize-pic">{pic}</span>
          <div>
            <b>{title}</b>
            <p>{text}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

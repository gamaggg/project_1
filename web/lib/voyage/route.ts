// «Кругосветка» (черновик 17.12.2026): где на общем круге стоит лодка клана.
// Круг — VOYAGE_PORTS (scripts/build-voyage-route.mjs): все города игры, 1 метр битвы = 5 км пути (KM_PER_METER). Клан стартует из
// своего города и плывёт по кругу в одну сторону; пройденный путь копится из месяца в месяц, полный круг — «Кругосветка
// пройдена». Здесь только геометрия: позиция, путь для рисования, пройденные порты, ближайший порт.
import { CITIES, type CityId, type CountryId } from '@/lib/data/city'
import { VOYAGE_PORTS, VOYAGE_RING_KM } from '@/lib/data/voyageRoute'

export type LngLat = [number, number]

const PORT_INDEX = new Map<CityId, number>(VOYAGE_PORTS.map((p, i) => [p.id, i]))
const N = VOYAGE_PORTS.length

export const portLngLat = (i: number): LngLat => {
  const c = CITIES[VOYAGE_PORTS[((i % N) + N) % N].id]
  return [c.center[1], c.center[0]]
}
const legKm = (i: number) => (i === N - 1 ? VOYAGE_RING_KM - VOYAGE_PORTS[i].km : VOYAGE_PORTS[i + 1].km - VOYAGE_PORTS[i].km)

// Точка на дуге большого круга между a и b (t от 0 до 1): так длинный переход (Иссык-Куль → Чиангмай) на глобусе
// идёт дугой, а не прямой линией проекции.
function slerp(a: LngLat, b: LngLat, t: number): LngLat {
  const r = Math.PI / 180
  const [l1, p1, l2, p2] = [a[0] * r, a[1] * r, b[0] * r, b[1] * r]
  const v1 = [Math.cos(p1) * Math.cos(l1), Math.cos(p1) * Math.sin(l1), Math.sin(p1)]
  const v2 = [Math.cos(p2) * Math.cos(l2), Math.cos(p2) * Math.sin(l2), Math.sin(p2)]
  const dot = Math.min(1, Math.max(-1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]))
  const w = Math.acos(dot)
  if (w < 1e-9) return a
  const s1 = Math.sin((1 - t) * w) / Math.sin(w)
  const s2 = Math.sin(t * w) / Math.sin(w)
  const v = [s1 * v1[0] + s2 * v2[0], s1 * v1[1] + s2 * v2[1], s1 * v1[2] + s2 * v2[2]]
  return [Math.atan2(v[1], v[0]) / r, Math.atan2(v[2], Math.hypot(v[0], v[1])) / r]
}
// Дуга перехода i → i+1 от доли t0 до t1, точка на каждые ~60 км.
function arc(i: number, t0 = 0, t1 = 1): LngLat[] {
  const a = portLngLat(i)
  const b = portLngLat(i + 1)
  const steps = Math.max(1, Math.ceil((legKm(i) * (t1 - t0)) / 60))
  const out: LngLat[] = []
  for (let k = 0; k <= steps; k++) out.push(slerp(a, b, t0 + ((t1 - t0) * k) / steps))
  return out
}

// Весь круг (для пунктира маршрута).
export function ringPath(): LngLat[] {
  const out: LngLat[] = []
  for (let i = 0; i < N; i++) out.push(...arc(i).slice(i ? 1 : 0))
  return out
}

export type VoyagePosition = {
  laps: number // сколько полных кругов пройдено
  leg: number // номер перехода, на котором лодка (от порта leg к порту leg+1)
  t: number // доля перехода
  at: LngLat
  bearing: number // курс в градусах (для носа лодки)
  passed: number // портов пройдено от старта (с повторами на следующих кругах)
  next: CityId // ближайший порт впереди
  toNext: number // км до него
  last: CityId // последний пройденный порт (или родной город)
}

// Порт, откуда плывёт клан. Круг заморожен (18.12.2026): у города, которого нет в круге, — ближайший порт по прямой
// (как scripts/build-voyage-home-ports.mjs для базы).
const homeCache = new Map<CityId, number>()
export function homeIndex(city: CityId): number {
  const own = PORT_INDEX.get(city)
  if (own !== undefined) return own
  const cached = homeCache.get(city)
  if (cached !== undefined) return cached
  const c = CITIES[city]
  if (!c) return 0
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  let best = 0
  let bestKm = Infinity
  VOYAGE_PORTS.forEach((p, i) => {
    const o = CITIES[p.id].center
    const h = Math.sin(rad(o[0] - c.center[0]) / 2) ** 2 + Math.cos(rad(c.center[0])) * Math.cos(rad(o[0])) * Math.sin(rad(o[1] - c.center[1]) / 2) ** 2
    const km = 2 * R * Math.asin(Math.sqrt(h))
    if (km < bestKm) (best = i), (bestKm = km)
  })
  homeCache.set(city, best)
  return best
}

export function positionOf(home: CityId, km: number): VoyagePosition {
  km = Math.max(0, km) // данные с ошибкой (км месяца больше всего пути) не должны уводить лодку назад по кругу
  const h = homeIndex(home)
  const laps = Math.floor(km / VOYAGE_RING_KM)
  let rest = km - laps * VOYAGE_RING_KM
  let leg = h
  let passed = laps * N
  while (rest >= legKm(leg % N)) {
    rest -= legKm(leg % N)
    leg++
    passed++
  }
  const li = leg % N
  const t = legKm(li) ? rest / legKm(li) : 0
  const at = slerp(portLngLat(li), portLngLat(li + 1), t)
  const ahead = slerp(portLngLat(li), portLngLat(li + 1), Math.min(1, t + 0.02))
  const bearing = (Math.atan2(ahead[0] - at[0], ahead[1] - at[1]) * 180) / Math.PI
  return {
    laps,
    leg: li,
    t,
    at,
    bearing,
    passed,
    next: VOYAGE_PORTS[(li + 1) % N].id,
    // «ещё 0 км» не показываем: до города всегда хотя бы 1 км, пока его не прошли.
    toNext: Math.max(1, Math.ceil(legKm(li) - rest)),
    last: VOYAGE_PORTS[li].id,
  }
}

// Путь от `fromKm` до `toKm` (км от родного города) — след лодки на глобусе. Больше одного круга не рисуем.
export function trailPath(home: CityId, fromKm: number, toKm: number): LngLat[] {
  if (toKm <= fromKm) return []
  const span = Math.min(toKm - fromKm, VOYAGE_RING_KM - 1)
  const a = positionOf(home, toKm - span)
  const b = positionOf(home, toKm)
  const out: LngLat[] = []
  let i = a.leg
  let t0 = a.t
  for (let guard = 0; guard <= N + 1; guard++) {
    const last = i === b.leg && (guard > 0 || b.t >= a.t)
    const pts = arc(i, t0, last ? b.t : 1)
    out.push(...(out.length ? pts.slice(1) : pts))
    if (last) break
    i = (i + 1) % N
    t0 = 0
  }
  return out
}

// Порты, пройденные лодкой от родного города (по порядку), и страны, где она побывала, — «паспорт» клана.
export function passedPorts(home: CityId, km: number): CityId[] {
  const h = homeIndex(home)
  const p = positionOf(home, km)
  const out: CityId[] = []
  for (let k = 1; k <= Math.min(p.passed, N); k++) out.push(VOYAGE_PORTS[(h + k) % N].id)
  return out
}
// Штамп порта. Крым, Тайвань, Фолкленды (в игре не страны, NOT_A_COUNTRY) — свой отдельный штамп и +5, как у страны
// (решение владельца 18.12.2026); Крым — не Россия.
export const stampCountry = (id: CityId): CountryId | null => CITIES[id].country
export function stampsOf(home: CityId, km: number): CountryId[] {
  const seen = new Set<CountryId>()
  for (const id of [home, ...passedPorts(home, km)]) {
    const c = stampCountry(id)
    if (c) seen.add(c)
  }
  return [...seen]
}
// Следующие порты впереди (для «впереди: Казань 122 км, Набережные Челны 328 км»).
export function portsAhead(home: CityId, km: number, count: number): { id: CityId; km: number }[] {
  const p = positionOf(home, km)
  const out: { id: CityId; km: number }[] = []
  let d = p.toNext
  for (let k = 1; k <= count; k++) {
    const i = (p.leg + k) % N
    out.push({ id: VOYAGE_PORTS[i].id, km: d })
    d += legKm(i)
  }
  return out
}

export { VOYAGE_RING_KM, VOYAGE_PORTS }

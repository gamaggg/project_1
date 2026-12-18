// КРУГ ЗАМОРОЖЕН (решение владельца 18.12.2026): 476 городов, 204 719 км (Крым вручную перенесён между Констанцей и Кишинёвом). Не перезапускать: новые города в круг не
// добавляются, путь не меняется никогда.
// «Кругосветка» (черновик 17.12.2026): один общий круг через все запущенные города игры.
// Порядок — самый короткий замкнутый маршрут, какой удаётся найти (ближайший сосед + 2-opt + or-opt по дуге большого
// круга), начало круга — Батуми. Пишет lib/data/voyageRoute.ts (порядок городов и километры от начала круга)
// и supabase-drafts/voyage/00_ports_seed.sql (те же порты для базы).
// Запуск: cd web && node --no-warnings --import ./scripts/test-register.mjs scripts/build-voyage-route.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { CITY_LIST } from '../lib/data/city.ts'

const R = 6371
const rad = (d) => (d * Math.PI) / 180
function km(a, b) {
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// Крым, Тайвань, Фолкленды идут со своим кодом (crimea, tw, fk): свой штамп и +5, как у страны; Крым — не Россия.
const pts = CITY_LIST.map((c) => ({ id: c.id, cc: c.country, lat: c.center[0], lng: c.center[1] }))
const n = pts.length
const KM = pts.map((a) => pts.map((b) => km(a, b)))
// Решение 18.12.2026: все города России идут по кругу одним куском, а Украина — прямо перед ним. Тогда у любого
// российского клана Украина — последняя новая страна перед возвращением домой. Для этого переход между группами
// (Россия / Украина / остальные) стоит штраф: лучший круг пересекает границы групп ровно три раза.
// Крым для порядка круга — в украинской группе: так он встаёт на стыке Украины и России (Одесса → Крым → Анапа),
// по географии. Это только порядок портов, страной он не считается.
const group = (p) => (p.cc === 'ru' ? 'ru' : p.cc === 'ua' || p.cc === 'crimea' ? 'ua' : 'x')
const PENALTY = 50000
const D = pts.map((a, i) => pts.map((b, j) => KM[i][j] + (group(a) !== group(b) ? PENALTY : 0)))
const len = (t) => t.reduce((s, v, i) => s + D[v][t[(i + 1) % n]], 0)

function nearest(start) {
  const used = new Array(n).fill(false)
  const t = [start]
  used[start] = true
  for (let k = 1; k < n; k++) {
    const last = t[t.length - 1]
    let best = -1
    for (let j = 0; j < n; j++) if (!used[j] && (best < 0 || D[last][j] < D[last][best])) best = j
    t.push(best)
    used[best] = true
  }
  return t
}
function twoOpt(t) {
  let improved = true
  while (improved) {
    improved = false
    for (let i = 0; i < n - 1; i++)
      for (let j = i + 2; j < n; j++) {
        const a = t[i], b = t[i + 1], c = t[j], d = t[(j + 1) % n]
        if (a === d) continue
        if (D[a][c] + D[b][d] < D[a][b] + D[c][d] - 1e-9) {
          let l = i + 1, r = j
          while (l < r) [t[l], t[r]] = [t[r], t[l]], l++, r--
          improved = true
        }
      }
  }
  return t
}
function orOpt(t) {
  let improved = true
  while (improved) {
    improved = false
    for (let seg = 1; seg <= 3; seg++)
      for (let i = 0; i < n; i++) {
        const piece = []
        for (let k = 0; k < seg; k++) piece.push(t[(i + k) % n])
        const prev = t[(i - 1 + n) % n], next = t[(i + seg) % n]
        const gain = D[prev][piece[0]] + D[piece[seg - 1]][next] - D[prev][next]
        const rest = t.filter((v) => !piece.includes(v))
        for (let j = 0; j < rest.length; j++) {
          const a = rest[j], b = rest[(j + 1) % rest.length]
          for (const p of [piece, [...piece].reverse()]) {
            const cost = D[a][p[0]] + D[p[seg - 1]][b] - D[a][b]
            if (cost < gain - 1e-9) {
              t.splice(0, n, ...rest.slice(0, j + 1), ...p, ...rest.slice(j + 1))
              improved = true
              break
            }
          }
          if (improved) break
        }
        if (improved) break
      }
  }
  return t
}

let best = null
for (let s = 0; s < n; s += 7) {
  let t = twoOpt(nearest(s))
  t = twoOpt(orOpt(t))
  if (!best || len(t) < len(best)) best = [...t]
}
// Начало круга — Батуми, направление — так, чтобы следующей шла Анталья/Турция или что ближе (как вышло).
const b0 = best.indexOf(pts.findIndex((p) => p.id === 'batumi'))
best = [...best.slice(b0), ...best.slice(0, b0)]
// Направление: по ходу круга сначала Украина, потом Россия.
const uaToRu = best.some((v, i) => group(pts[v]) === 'ua' && group(pts[best[(i + 1) % n]]) === 'ru')
if (!uaToRu) best = [best[0], ...best.slice(1).reverse()]
const borders = best.filter((v, i) => group(pts[v]) !== group(pts[best[(i + 1) % n]])).length
if (borders !== 3) throw new Error(`круг пересекает границы групп ${borders} раз, а не 3`)

let acc = 0
const ports = best.map((v, i) => {
  const row = { id: pts[v].id, cc: pts[v].cc, km: Math.round(acc) }
  acc += KM[v][best[(i + 1) % n]]
  return row
})
const total = Math.round(acc)
console.log('cities', n, 'ring km', total)

const ts = `// Сгенерировано scripts/build-voyage-route.mjs — руками не править.
// «Кругосветка»: общий круг через все города игры. km — расстояние от начала круга (Батуми) по дугам большого круга.
import type { CityId } from './city'

export const VOYAGE_RING_KM = ${total}
export const VOYAGE_PORTS: { id: CityId; km: number }[] = [
${ports.map((p) => `  { id: '${p.id}', km: ${p.km} },`).join('\n')}
]
`
writeFileSync(new URL('../lib/data/voyageRoute.ts', import.meta.url), ts)
mkdirSync(new URL('../supabase-drafts/voyage/', import.meta.url), { recursive: true })
const sql = `-- Сгенерировано scripts/build-voyage-route.mjs: порты «Кругосветки» (${n} городов, круг ${total} км).
insert into public.voyage_ports (seq, city, country, km) values
${ports.map((p, i) => `  (${i}, '${p.id}', '${p.cc}', ${p.km})`).join(',\n')}
on conflict (seq) do update set city = excluded.city, country = excluded.country, km = excluded.km;
update public.voyage_config set ring_km = ${total} where id = 1;
`
writeFileSync(new URL('../supabase-drafts/voyage/00_ports_seed.sql', import.meta.url), sql)

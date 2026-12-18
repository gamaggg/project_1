// «Кругосветка»: порты старта для городов, которых нет в круге. Круг заморожен (решение владельца 18.12.2026): новые
// города в него не добавляются, их кланы плывут из ближайшего порта круга. Круг этот скрипт не трогает — только пишет
// supabase-drafts/voyage/02_home_ports.sql (таблица voyage_home_ports). Запускать после добавления новых городов в игру,
// когда Кругосветка уже работает, и применять получившийся файл (как миграцию, после «применяй»).
// Запуск: cd web && node --no-warnings --import ./scripts/test-register.mjs scripts/build-voyage-home-ports.mjs
import { writeFileSync } from 'node:fs'
import { CITY_LIST, CITIES } from '../lib/data/city.ts'
import { VOYAGE_PORTS } from '../lib/data/voyageRoute.ts'

const rad = (d) => (d * Math.PI) / 180
function km(a, b) {
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}
const inRing = new Set(VOYAGE_PORTS.map((p) => p.id))
const rows = CITY_LIST.filter((c) => !inRing.has(c.id)).map((c) => {
  let best = null
  for (const p of VOYAGE_PORTS) {
    const d = km(c.center, CITIES[p.id].center)
    if (!best || d < best.d) best = { id: p.id, d }
  }
  return { city: c.id, port: best.id, d: Math.round(best.d) }
})
for (const r of rows) console.log(`${r.city} → ${r.port} (${r.d} км)`)
console.log('городов вне круга:', rows.length)
const sql = `-- Сгенерировано scripts/build-voyage-home-ports.mjs: порты старта для городов вне замороженного круга (${rows.length}).
${rows.length ? `insert into public.voyage_home_ports (city, port) values
${rows.map((r) => `  ('${r.city}', '${r.port}')`).join(',\n')}
on conflict (city) do update set port = excluded.port;` : '-- Все города игры в круге: добавлять нечего.'}
`
writeFileSync(new URL('../supabase-drafts/voyage/02_home_ports.sql', import.meta.url), sql)

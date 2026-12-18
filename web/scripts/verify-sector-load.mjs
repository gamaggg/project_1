// Checks that the map drawn by the new load of sectors (a static file per city + only the rows that
// matter) is exactly the map the old load drew (every row of the city + one static file), on live
// data, for every city, for a guest and for real players. Read-only: uses the public anon key from
// .env.local and prints nothing secret.
//
//   node --no-warnings --import ./scripts/test-register.mjs scripts/verify-sector-load.mjs
//
//   --no-kind-changed   before territories.kind_changed_at exists (the filter without that clause)
//   --break=<a,b,…>     drops those clauses from the filter: the check must then FAIL, which shows it can
//
// Exit code 0 = identical everywhere.

import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
// Only the cities players can pick: a city waiting for its migrations has no file and no rows yet.
import { CITY_LIST, sectorIdRange } from '@/lib/data/city.ts'
import { TERRITORY_COLUMNS, geometryCitiesNeeded, mergeTerritories, touchedRowsFilter, withCorners } from '@/lib/data/territoryMerge.ts'
import { fetchTerritoryRows } from '@/lib/data/territoryRows.ts'
import { SECTOR_GEOMETRY_VERSION } from '@/lib/data/sectorGeometryVersion.ts'
import { oldMerge } from '../tests/support/oldTerritoryMerge.mjs'

const root = new URL('../', import.meta.url)
const env = Object.fromEntries(
  readFileSync(new URL('.env.local', root), 'utf8')
    .split('\n')
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')])
)
// Gentle on the database (18.12.2026): with ~825k sectors an unpaused run of thousands of view queries made
// the small database miss the guest's 3 s timeout, for players too. A pause before each request, and a
// 5xx (a statement timeout) is retried after a rest instead of ending the run.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const pauseMs = Number(process.argv.find((a) => a.startsWith('--pause='))?.slice(8) ?? 150)
let retries = 0
const gentleFetch = async (input, init) => {
  for (let attempt = 0; ; attempt++) {
    await sleep(pauseMs)
    const res = await fetch(input, init)
    if (res.status < 500 || attempt >= 5) return res
    retries++
    console.log(`  database answered ${res.status}, resting 10 s (retry ${attempt + 1})`)
    await sleep(10_000)
  }
}
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false }, global: { fetch: gentleFetch } })
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const noKindChanged = process.argv.includes('--no-kind-changed')
const breakClauses = (arg('break') ?? '').split(',').filter(Boolean)

const readJson = (name) => JSON.parse(readFileSync(new URL(`public/data/${name}`, root), 'utf8'))
// The files carry no corners (22.11.2026): the app draws them from the centre, so the check does the same.
const files = Object.fromEntries(CITY_LIST.map((c) => [c.id, withCorners(readJson(`sectors-${c.idPrefix}.${SECTOR_GEOMETRY_VERSION}.json`))]))
// The old load had one file for every city (public/data/sectors.json, removed 13.11.2026): the city files together.
const legacy = Object.values(files).flatMap((f) => f.sectors)

// Old load: every row, then what the old query would have returned for each scenario.
const allRows = []
// City by city (its id range) and by key, not offsets over the whole view: with ~230k rows (cities wave 4,
// 12.12.2026) a query over the whole view ran into the statement timeout.
for (const c of CITY_LIST) {
  const r = sectorIdRange(c.idPrefix)
  for (let last = ''; ; ) {
    const { data, error } = await supabase.from('territories_with_stats').select(TERRITORY_COLUMNS).gte('id', r.from).lt('id', r.to).gt('id', last).order('id').limit(1000)
    if (error) throw error
    allRows.push(...data)
    if (data.length < 1000) break
    last = data[data.length - 1].id
  }
}
console.log(`database: ${allRows.length} rows, ${allRows.filter((r) => r.is_deleted).length} deleted`)

// Players to check as: the biggest holders of each city, anyone holding in two cities, a co-holder, a player with nothing.
const ownedBy = new Map()
for (const r of allRows) if (r.owner_id && !r.is_deleted) ownedBy.set(r.owner_id, (ownedBy.get(r.owner_id) ?? new Set()).add(/^[A-Z]*/.exec(r.id)[0]))
const counts = new Map()
for (const r of allRows) if (r.owner_id && !r.is_deleted) counts.set(r.owner_id, (counts.get(r.owner_id) ?? 0) + 1)
const players = new Set([...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id]) => id))
for (const [id, cities] of ownedBy) if (cities.size > 1) players.add(id)
for (const r of allRows) for (const h of Array.isArray(r.co_holders) ? r.co_holders : []) if (players.size < 14) players.add(h.id)
players.add('00000000-0000-0000-0000-000000000000')
const scenarios = [undefined, ...players]

let touchedFilter = (builtAt) => {
  let f = touchedRowsFilter(builtAt)
  if (noKindChanged) f = f.split(',').filter((p) => p !== 'kind_changed_at.not.is.null').join(',')
  if (breakClauses.length) f = f.split(',').filter((p) => !breakClauses.includes(p)).join(',')
  return f
}

let bad = 0
let checked = 0
let newRowsTotal = 0
let oldRowsTotal = 0
for (const city of CITY_LIST) {
  for (const userId of scenarios) {
    const prefix = city.idPrefix
    const oldRows = allRows.filter((r) => r.id.startsWith(prefix) || (userId && r.owner_id === userId))
    const prev = oldMerge({ city: city.id, userId, geometry: legacy, rows: oldRows })

    const rows = await fetchTerritoryRows(supabase, { prefix, userId, touched: touchedFilter(files[city.id].builtAt) })
    const geometry = geometryCitiesNeeded(city.id, rows).flatMap((c) => files[c].sectors)
    const next = mergeTerritories({ city: city.id, userId, geometry, rows })

    checked++
    newRowsTotal += rows.length
    oldRowsTotal += oldRows.length
    const a = JSON.stringify(prev)
    const b = JSON.stringify(next)
    if (a !== b) {
      bad++
      const byId = new Map(prev.map((t) => [t.id, t]))
      const diff = []
      for (const t of next) if (JSON.stringify(byId.get(t.id)) !== JSON.stringify(t)) diff.push(t.id)
      const nextIds = new Set(next.map((t) => t.id))
      const missing = prev.filter((t) => !nextIds.has(t.id)).map((t) => t.id)
      console.log(`DIFFERENT ${city.id} as ${userId ?? 'guest'}: old ${prev.length} sectors, new ${next.length}; changed ${diff.length} (${diff.slice(0, 5)}), missing in new ${missing.length} (${missing.slice(0, 5)})`)
      const id = diff[0]
      if (id) console.log('  old', JSON.stringify(byId.get(id)), '\n  new', JSON.stringify(next.find((t) => t.id === id)))
    }
  }
  const guest = oldMerge({ city: city.id, userId: undefined, geometry: legacy, rows: allRows.filter((r) => r.id.startsWith(city.idPrefix)) })
  console.log(`${city.id}: ${guest.length} sectors on the map, checked as guest and ${scenarios.length - 1} players`)
}
console.log(`rows asked for from the database, summed over all ${checked} checks: new ${newRowsTotal} vs old ${oldRowsTotal} (${((1 - newRowsTotal / oldRowsTotal) * 100).toFixed(1)}% fewer)`)
console.log(bad ? `FAILED: ${bad} of ${checked} checks differ` : `OK: all ${checked} checks identical`)
console.log(`database 5xx retried: ${retries}`)
process.exit(bad ? 1 : 0)

import type { CityId } from '@/lib/data/city'
import { W4_BBOX } from '@/lib/data/citiesW4'
import type { TerritoryKind } from '@/lib/data/types'

// Reproduces the exact hex grids tools/fishing-hex/build_hex.mjs (Batumi) and
// build_hex_moscow.mjs (Moscow) used to generate public/data/sectors.json
// (via @turf/turf's hexGrid), so an admin-placed sector snaps to the SAME
// grid and tiles seamlessly with the existing sectors without shifting any
// of them. Ported by hand instead of depending on @turf/turf client-side:
// turf's hexGrid centers its whole output within the given bbox (see its
// x_adjust/y_adjust), so calling it again with a bigger bbox to cover a new
// area silently re-phases every cell — verified empirically
// (tools/fishing-hex/hex_grid_probe2.mjs) rather than assumed. What's stable
// across bbox sizes is the *formula* itself, so this fixes each city's
// constants once from that city's own bbox/cellSide and treats its grid as
// infinite from there — verified byte-for-byte against stored sectors in
// both cities (0 center/corner mismatches) — see DECISIONS.md.
//
// A degree of longitude covers fewer meters the further from the equator you
// are (meters/° ≈ 111,320 × cos(lat)), so the SAME real-world WIDTH_M produces
// a *different* east-west cellWidth in degrees at Moscow's ~55.7°N than at
// Batumi's ~41.6°N (measured ~1.33× wider in degrees at Moscow) — this is why
// each city needs its own grid rather than one shared set of constants
// (previously hardcoded to Batumi's bbox only, which made every admin-placed
// draft on the Moscow map come out ~25% too narrow and phased against the
// wrong grid entirely).

const WIDTH_M = 600
const CELL_SIDE_M = WIDTH_M / Math.sqrt(3)
const EARTH_RADIUS_M = 6371008.8

const BBOXES: Record<CityId, { s: number; w: number; n: number; e: number }> = {
  batumi: { s: 41.48, w: 41.5, n: 41.72, e: 41.8 },
  moscow: { s: 55.5718, w: 37.3688, n: 55.9111, e: 37.8435 },
  // The new cities' sectors are numbered in order (P0001…), but cut from one grid per
  // city with these exact bboxes (tools/fishing-hex/cities.mjs): keep the two in step.
  spb: { s: 59.62, w: 29.4, n: 60.25, e: 30.77 },
  sochi: { s: 43.385, w: 39.14, n: 44.04, e: 40.015 },
  tbilisi: { s: 41.62, w: 44.65, n: 41.84, e: 45.02 },
  kazan: { s: 55.33, w: 48.34, n: 56.21, e: 49.87 },
  nnov: { s: 55.57, w: 43.06, n: 56.7, e: 45.3 },
  varna: { s: 41.985, w: 27.25, n: 43.735, e: 28.65 },
  anapa: { s: 44.7, w: 36.88, n: 45.2, e: 37.66 },
  kyiv: { s: 49.94, w: 29.81, n: 50.87, e: 31.25 },
  odesa: { s: 46.07, w: 30.21, n: 46.9, e: 31.23 },
  yerevan: { s: 39.8, w: 44.0, n: 40.66, e: 45.55 },
  // Krasnodar, Baku and Ganja were later widened (owner, 09.12.2026): their cities.mjs bbox grew, the
  // grid stays on the first box (gridFrom), which is what stands here.
  krasnodar: { s: 44.69, w: 38.26, n: 45.49, e: 39.77 },
  baku: { s: 40.02, w: 49.4, n: 40.72, e: 50.36 },
  ganja: { s: 40.33, w: 45.89, n: 41.03, e: 46.87 },
  qusar: { s: 41.13, w: 48.02, n: 41.72, e: 48.85 },
  ...W4_BBOX,
}

// Same haversine turf's own distance() uses, needed only to convert
// CELL_SIDE_M into degrees the same way hexGrid does (via the bbox's own
// center latitude) — not a general-purpose distance function.
function haversineMeters(lng1: number, lat1: number, lng2: number, lat2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * EARTH_RADIUS_M
}

type Grid = {
  west: number
  south: number
  cellWidth: number
  cellHeight: number
  hexHeight: number
  xInterval: number
  yInterval: number
  xAdjust: number
  yAdjust: number
}

function buildGrid(bbox: { s: number; w: number; n: number; e: number }): Grid {
  const [west, south, east, north] = [bbox.w - 0.01, bbox.s - 0.01, bbox.e + 0.01, bbox.n + 0.01]
  const centerY = (south + north) / 2
  const centerX = (west + east) / 2
  const xFraction = (CELL_SIDE_M * 2) / haversineMeters(west, centerY, east, centerY)
  const cellWidth = xFraction * (east - west)
  const yFraction = (CELL_SIDE_M * 2) / haversineMeters(centerX, south, centerX, north)
  const cellHeight = yFraction * (north - south)
  const radius = cellWidth / 2
  const hexWidth = radius * 2
  const hexHeight = (Math.sqrt(3) / 2) * cellHeight
  const xInterval = (3 / 4) * hexWidth
  const yInterval = hexHeight
  const boxWidth = east - west
  const boxHeight = north - south
  const xSpan = (boxWidth - hexWidth) / (hexWidth - radius / 2)
  const xCount = Math.floor(xSpan)
  const xAdjust = (xCount * xInterval - radius / 2 - boxWidth) / 2 - radius / 2 + xInterval / 2
  const yCount = Math.floor((boxHeight - hexHeight) / hexHeight)
  let yAdjust = (boxHeight - yCount * hexHeight) / 2
  if (yCount * hexHeight - boxHeight > hexHeight / 2) yAdjust -= hexHeight / 4
  return { west, south, cellWidth, cellHeight, hexHeight, xInterval, yInterval, xAdjust, yAdjust }
}

const GRIDS = Object.fromEntries((Object.keys(BBOXES) as CityId[]).map((id) => [id, buildGrid(BBOXES[id])])) as Record<CityId, Grid>

function cellCenter(grid: Grid, x: number, y: number): { lng: number; lat: number } {
  const isOdd = ((x % 2) + 2) % 2 === 1
  const lng = x * grid.xInterval + grid.west - grid.xAdjust
  let lat = y * grid.yInterval + grid.south + grid.yAdjust
  if (isOdd) lat -= grid.hexHeight / 2
  return { lng, lat }
}

// Cube-round-free nearest-cell lookup: invert the center formula for both
// possible x parities (the y formula's odd-column offset depends on it),
// try the neighboring integer on each axis, and keep whichever actual
// cell center ends up physically closest to the clicked point.
export function nearestHexCenter(lat: number, lng: number, city: CityId): { lat: number; lng: number; gridX: number; gridY: number } {
  const grid = GRIDS[city]
  const xRaw = (lng - grid.west + grid.xAdjust) / grid.xInterval
  let best: { x: number; y: number; lng: number; lat: number; d: number } | null = null
  for (const x of [Math.floor(xRaw), Math.ceil(xRaw)]) {
    const isOdd = ((x % 2) + 2) % 2 === 1
    const yShift = isOdd ? grid.hexHeight / 2 : 0
    const yRaw = (lat - grid.south - grid.yAdjust + yShift) / grid.yInterval
    for (const y of [Math.floor(yRaw), Math.ceil(yRaw)]) {
      const c = cellCenter(grid, x, y)
      const d = Math.hypot(c.lng - lng, c.lat - lat)
      if (!best || d < best.d) best = { x, y, ...c, d }
    }
  }
  return { lat: best!.lat, lng: best!.lng, gridX: best!.x, gridY: best!.y }
}

// Flat-top hexagon corners around a center, same cellWidth/cellHeight radii
// that city's own build_hex*.mjs's turf.hexGrid used — verified to reproduce
// every stored sector's corners exactly. Returned as [lat, lng] pairs,
// matching sectors.json / Territory['corners'].
export function hexCorners(centerLat: number, centerLng: number, city: CityId): [number, number][] {
  const grid = GRIDS[city]
  const rx = grid.cellWidth / 2
  const ry = grid.cellHeight / 2
  const corners: [number, number][] = []
  for (let i = 0; i < 6; i++) {
    const angle = ((2 * Math.PI) / 6) * i
    corners.push([+(centerLat + ry * Math.sin(angle)).toFixed(6), +(centerLng + rx * Math.cos(angle)).toFixed(6)])
  }
  return corners
}

export type NewSectorDraft = {
  id: string
  kind: TerritoryKind
  lat: number
  lng: number
  corners: [number, number][]
  gridX: number
  gridY: number
}

// Builds the full draft for a sector at a clicked point, id not yet assigned
// (caller numbers it against the currently-known sector set — see
// nextSectorId below).
export function draftHexAt(lat: number, lng: number, kind: TerritoryKind, city: CityId): Omit<NewSectorDraft, 'id'> {
  const center = nearestHexCenter(lat, lng, city)
  return {
    kind,
    lat: center.lat,
    lng: center.lng,
    corners: hexCorners(center.lat, center.lng, city),
    gridX: center.gridX,
    gridY: center.gridY,
  }
}

// Existing ids of a given city's prefix are all e.g. "B" + exactly 4 digits
// but sparse (only water-touching cells from the original generation were
// kept) — next available is just one past the highest number seen so far for
// THAT prefix, independent of grid position. Other cities' ids are ignored
// (a mixed id list — the app has no per-city query for this — would
// otherwise let Moscow's higher numbers push new Batumi ids way out, or vice
// versa). Four digits, five where a city ran out of them (Moscow, from M10001).
// Small cities with a three-letter code (DOA…, wave 7, 18.12.2026) are numbered with three digits (DOA001):
// a new id keeps the width the city already has, four where it has no sectors yet.
export function nextSectorId(existingIds: Iterable<string>, offset: number, prefix: string): string {
  let max = 0
  let width = 0
  for (const id of existingIds) {
    if (!id.startsWith(prefix)) continue
    const digits = id.slice(prefix.length)
    if (!/^\d+$/.test(digits)) continue
    max = Math.max(max, parseInt(digits, 10))
    width = Math.max(width, digits.length)
  }
  const next = max + offset
  // Moscow's sectors up to the A-108 (09.12.2026) are numbered from M10001: five digits are fine (a city's sectors
  // are a key range, id >= 'M' and id < 'N'); more than that means existingIds was not the real set.
  if (next > 99999) throw new Error(`sector id ${prefix}${next} would exceed 5 digits`)
  return prefix + String(next).padStart(width || 4, '0')
}

// A still map for «Неделя в городе» (08.12.2026): one Mapbox Static Images picture under the week's sectors,
// plus where each sector lands on it. A plain <img> and an SVG on top, so the same markup works in the app and
// in the server's image for «Поделиться» (no WebGL, no tiles). Web Mercator, 512-px world at zoom 0 — the
// Static Images API's own projection, so the hexes sit exactly on the water they belong to.

import { hexCorners } from '@/lib/data/hexGrid'
import type { CityId } from '@/lib/data/city'

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? ''

const worldX = (lng: number, z: number) => ((lng + 180) / 360) * 512 * 2 ** z
const worldY = (lat: number, z: number) => {
  const s = Math.sin((lat * Math.PI) / 180)
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 512 * 2 ** z
}
const lngOf = (x: number, z: number) => (x / (512 * 2 ** z)) * 360 - 180
const latOf = (y: number, z: number) => {
  const n = Math.PI - (2 * Math.PI * y) / (512 * 2 ** z)
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

export type RecapMap = {
  url: string
  // Box position of a point, in the picture's own pixels (w × h).
  at: (lat: number, lng: number) => [number, number]
  // A sector's six corners as SVG points in the same pixels.
  hex: (lat: number, lng: number) => string
}

// A w × h picture that holds every point with `pad` px to spare, never closer than `maxZoom`.
// `scale` 2 asks Mapbox for a sharper picture (for a slide that zooms in on it).
export function recapMap(city: CityId, points: { lat: number; lng: number }[], w: number, h: number, opts: { pad?: number; maxZoom?: number; minZoom?: number; scale?: 1 | 2 } = {}): RecapMap {
  const pad = opts.pad ?? 90
  const corners = points.flatMap((p) => hexCorners(p.lat, p.lng, city))
  const lats = corners.map((c) => c[0])
  const lngs = corners.map((c) => c[1])
  const [s, n, wst, e] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
  // Zoom from the box at zoom 0, then clamped.
  const spanX = worldX(e, 0) - worldX(wst, 0)
  const spanY = worldY(s, 0) - worldY(n, 0)
  let z = Math.min(Math.log2((w - pad * 2) / Math.max(spanX, 1e-9)), Math.log2((h - pad * 2) / Math.max(spanY, 1e-9)))
  z = Math.max(opts.minZoom ?? 9, Math.min(opts.maxZoom ?? 15, z))
  z = Math.floor(z * 100) / 100
  const cx = (worldX(wst, z) + worldX(e, z)) / 2
  const cy = (worldY(s, z) + worldY(n, z)) / 2
  const at = (lat: number, lng: number): [number, number] => [worldX(lng, z) - cx + w / 2, worldY(lat, z) - cy + h / 2]
  const hex = (lat: number, lng: number) =>
    hexCorners(lat, lng, city)
      .map(([la, ln]) => at(la, ln).map((v) => v.toFixed(1)).join(','))
      .join(' ')
  const retina = opts.scale === 2 ? '@2x' : ''
  const url = `https://api.mapbox.com/styles/v1/mapbox/light-v11/static/${lngOf(cx, z).toFixed(6)},${latOf(cy, z).toFixed(6)},${z}/${Math.round(w)}x${Math.round(h)}${retina}?access_token=${TOKEN}&logo=false&attribution=false`
  return { url, at, hex }
}

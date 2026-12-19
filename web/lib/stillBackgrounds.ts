import { wasStrained } from '@/lib/mapbox/lightMode'

// Whether live backgrounds (profile, clan, shop previews) show one still frame instead of moving: only when the player
// asked for less motion. From 15.12 to 19.12.2026 a phone whose page iOS had discarded in front of the player also got
// a still frame for 30 days; the owner wanted the motion back (19.12). A background moves while its screen is open and
// stops once the player leaves it (lib/observeScreenActive.ts lets the canvas go 10 s after that).
export function stillBackgrounds(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Pixel ratio for a 2D background canvas. A moving and a still canvas hold the same memory, so instead of stopping, a
// phone iOS already discarded (lib/crashBeacon.ts marks it for 30 days) draws its background at 1.25×, like the WebGL
// ones (BackgroundGL, AuroraGL): ~2.5× less memory than 2×, and a soft picture of rings and waves still reads fine.
export function backgroundPixelRatio(): number {
  if (typeof window === 'undefined') return 1
  return Math.min(window.devicePixelRatio || 1, wasStrained() ? 1.25 : 2)
}

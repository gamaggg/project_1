import { wasStrained } from '@/lib/mapbox/lightMode'

// Whether live backgrounds (profile, clan, shop previews) show one still frame instead of moving: when the player asked
// for less motion, and — since 15.12.2026 — on a phone whose page iOS has already thrown away in front of the player
// in the last 30 days (lib/crashBeacon.ts marks it; the same mark puts its map in light mode). The players with a live
// background were the ones discarded on the profile; the picture and colours stay, only the motion stops.
export function stillBackgrounds(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || wasStrained()
}

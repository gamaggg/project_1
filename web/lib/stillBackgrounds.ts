// Whether live backgrounds (profile, clan, shop previews) show one still frame instead of moving: only when the player
// asked for less motion. From 15.12 to 19.12.2026 a phone whose page iOS had discarded in front of the player also got
// a still frame for 30 days; the owner turned that off (19.12): a background moves while its screen is open and stops
// only once the player leaves it (lib/observeScreenActive.ts lets the canvas go 10 s after that).
export function stillBackgrounds(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// The city picker's dive into a chosen city (CityMap, 14.12.2026) already lands on it: the game map then must not
// fly there a second time. While the dive runs, the picker asks the game map (hidden under it) to stand on the city
// already, so its tiles load during the flight; at the end it marks the city change as arrived and MapScreen jumps.
import type { CityId } from '@/lib/data/city'

let arrived = false
let preload: ((id: CityId) => void) | null = null

export function markCityArrived(): void {
  arrived = true
}

export function takeCityArrived(): boolean {
  const was = arrived
  arrived = false
  return was
}

// MapScreen registers how to stand on a city early; the picker calls it when the dive starts.
export function onCityPreload(fn: ((id: CityId) => void) | null): void {
  preload = fn
}

export function preloadCity(id: CityId): void {
  preload?.(id)
}

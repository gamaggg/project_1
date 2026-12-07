// A tiny bus between the places that ask for the player's position (the «+» button, the
// «my location» button) or the camera (the catch camera) and the one GeoHelpModal mounted
// in the app shell: when the phone refuses access, the modal explains where to switch it on
// and offers a recheck.
export type HelpKind = 'geo' | 'camera'
// phoneCamera: the iPhone fallback (CameraScreen) — open the phone's own camera instead of rechecking.
type Listener = (kind: HelpKind, retry: (() => void) | null, phoneCamera?: (() => void) | null) => void

let listener: Listener | null = null

export function showGeoHelp(retry: () => void) {
  listener?.('geo', retry)
}

export function showCameraHelp(retry: () => void, phoneCamera?: (() => void) | null) {
  listener?.('camera', retry, phoneCamera ?? null)
}

export function subscribeGeoHelp(l: Listener) {
  listener = l
  return () => {
    if (listener === l) listener = null
  }
}

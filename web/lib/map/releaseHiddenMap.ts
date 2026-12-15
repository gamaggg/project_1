import { observeScreenActive } from '@/lib/observeScreenActive'

// The map screen stays mounted for the whole session (screens never unmount), and so did its two full-screen
// canvases: the Mapbox map (WebGL, its drawing buffer and depth buffer at the page's pixel ratio) and Leaflet's
// sector canvas (the viewport plus its swipe padding, ×2). The report of every page iOS threw away in front of the
// player names 11–23 MB of canvases on the profile, the activity feed or the clan — that is this map, out of
// sight. Like the live backgrounds (lib/observeScreenActive.ts observeScreenActiveReleasing), after
// RELEASE_AFTER_MS hidden both canvases are cut to 1×1; when the map screen is shown again they get their size
// back and are drawn before the next frame (the MutationObserver behind observeScreenActive runs before paint).
// The map itself — position, tiles, sectors — stays as it is; only the pixels are let go. 15.12.2026.
const RELEASE_AFTER_MS = 10_000

type LeafletCanvasRenderer = { _container?: HTMLCanvasElement; _update?: () => void; _map?: unknown }
type GlMap = {
  getCanvas: () => HTMLCanvasElement
  transform: { width: number; height: number }
  _resizeCanvas?: (w: number, h: number) => void
  triggerRepaint: () => void
}

export function releaseMapWhileHidden(container: HTMLElement, renderer: LeafletCanvasRenderer | null, glMap: GlMap | null): () => void {
  let timer = 0
  let released = false

  const release = () => {
    released = true
    const sectors = renderer?._container
    if (sectors) {
      sectors.width = 1
      sectors.height = 1
    }
    const gl = glMap?.getCanvas()
    if (gl && typeof glMap?._resizeCanvas === 'function') {
      gl.width = 1
      gl.height = 1
    }
  }
  const restore = () => {
    if (!released) return
    released = false
    // Leaflet sizes its canvas to the current bounds and redraws every polygon into it.
    if (renderer?._map && typeof renderer._update === 'function') renderer._update()
    if (glMap && typeof glMap._resizeCanvas === 'function') {
      glMap._resizeCanvas(glMap.transform.width, glMap.transform.height)
      glMap.triggerRepaint()
    }
  }

  const stop = observeScreenActive(container, (active) => {
    window.clearTimeout(timer)
    if (active) restore()
    else timer = window.setTimeout(release, RELEASE_AFTER_MS)
  })
  return () => {
    window.clearTimeout(timer)
    stop()
  }
}

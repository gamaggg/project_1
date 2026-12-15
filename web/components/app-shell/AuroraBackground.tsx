'use client'

import { useEffect, useMemo, useRef } from 'react'
import { observeScreenActiveReleasing } from '@/lib/observeScreenActive'
import { stillBackgrounds } from '@/lib/stillBackgrounds'

// «Сияние»: slow-drifting diagonal colour bands, blurred.
//
// Until 15.12.2026 this was pure CSS — the preset's repeating-linear-gradient as a 300%-sized background, its
// background-position animated, under `filter: blur(18px)` and `mix-blend-mode: screen`. Safari repainted and re-blurred
// that layer every frame at the screen's full pixel ratio (×3 on an iPhone), and the players with an aurora background
// were the ones whose page iOS threw away on the profile most often (20 of their 31 discarded pages were on the
// profile; with no background, 1 of 20). Now the same picture is worked out here, on a grid of one cell per 6 CSS px
// (the blur leaves nothing finer to see), blurred the same way and stretched to the box: a canvas of a few thousand
// pixels instead of a full-resolution blurred layer, at most 30 frames a second, stopped off screen.
//
// What the CSS did, and is done here the same way: the layer is the box of `.hero-aurora-layer` (20px past the panel on
// every side, the panel clips it); the gradient fills a tile 3× the box (1.5× for the small `swatch` previews),
// repeated; the tile slides by `background-position` x 0% → 150% (swatch 0% → 300%), y 50%, in 24 s, phase-locked to
// the wall clock so every aurora on the screen is at the same point; then a Gaussian blur of 18px (14px for the light
// presets) with transparent outside the box. Opacity and the blend mode stay in globals.css.
const AURORA_LOOP_MS = 24_000
const CELL = 6
const SUBSAMPLES = 3
const FRAME_MS = 1000 / 30

type Stop = { at: number; c: [number, number, number, number] } // premultiplied RGBA 0..1
type Gradient = { angle: number; stops: Stop[] }

function parseColor(s: string): [number, number, number, number] {
  s = s.trim()
  if (s === 'transparent') return [0, 0, 0, 0]
  const hex = s.replace('#', '')
  const full = hex.length === 3 ? hex.split('').map((h) => h + h).join('') : hex
  const n = parseInt(full.slice(0, 6), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]
}

// The presets' own strings: `repeating-linear-gradient(<deg>deg, <#hex|transparent> <n>%, …)`.
function parseGradient(css: string): Gradient {
  const body = css.slice(css.indexOf('(') + 1, css.lastIndexOf(')'))
  const parts = body.split(',').map((p) => p.trim())
  const angle = (parseFloat(parts[0]) * Math.PI) / 180
  const stops = parts.slice(1).map((p) => {
    const [color, pos] = p.split(/\s+/)
    return { at: parseFloat(pos) / 100, c: parseColor(color) }
  })
  return { angle, stops }
}

function colorAt(g: Gradient, f: number, out: number[]) {
  const { stops } = g
  const first = stops[0].at
  const period = stops[stops.length - 1].at - first
  let x = period > 0 ? first + ((((f - first) % period) + period) % period) : first
  if (x < first) x = first
  let i = 1
  while (i < stops.length - 1 && stops[i].at < x) i++
  const a = stops[i - 1]
  const b = stops[i]
  const span = b.at - a.at
  const k = span > 0 ? Math.min(1, Math.max(0, (x - a.at) / span)) : 1
  for (let j = 0; j < 4; j++) out[j] = a.c[j] + (b.c[j] - a.c[j]) * k
}

function gaussian(sigma: number): Float32Array {
  const r = Math.max(1, Math.ceil(sigma * 3))
  const k = new Float32Array(r * 2 + 1)
  let sum = 0
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma))
    k[i + r] = v
    sum += v
  }
  for (let i = 0; i < k.length; i++) k[i] /= sum
  return k
}

export function AuroraBackground({ gradient, light, swatch }: { gradient: string; light?: boolean; swatch?: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const parsed = useMemo(() => parseGradient(gradient), [gradient])

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!host || !canvas || !ctx) return

    const still = stillBackgrounds()
    const tile = swatch ? 1.5 : 3
    const end = swatch ? 3 : 1.5
    const blurPx = light ? 14 : 18
    const stillPhase = (Date.now() % AURORA_LOOP_MS) / AURORA_LOOP_MS

    let nx = 0
    let ny = 0
    let w = 0
    let h = 0
    let raw = new Float32Array(0)
    let tmp = new Float32Array(0)
    let kernel: Float32Array = new Float32Array(1)
    let image: ImageData | null = null
    let sized = false
    let active = false
    let visible = true
    let running = false
    let frameId = 0
    let lastDraw = 0
    const col = [0, 0, 0, 0]
    const sin = Math.sin(parsed.angle)
    const cos = Math.cos(parsed.angle)

    function paint(phase: number) {
      if (!image) return
      const tw = w * tile
      const th = h * tile
      const L = Math.abs(tw * sin) + Math.abs(th * cos)
      const ox = (w - tw) * phase * end
      const oy = (h - th) * 0.5
      const cellW = w / nx
      const cellH = h / ny
      // The gradient at each cell (a few samples across it: the bands are nearly upright and move sideways).
      for (let j = 0; j < ny; j++) {
        const y = (j + 0.5) * cellH
        const v = (((y - oy) % th) + th) % th
        for (let i = 0; i < nx; i++) {
          let r = 0
          let g = 0
          let b = 0
          let a = 0
          for (let s = 0; s < SUBSAMPLES; s++) {
            const x = (i + (s + 0.5) / SUBSAMPLES) * cellW
            const u = (((x - ox) % tw) + tw) % tw
            const f = ((u - tw / 2) * sin - (v - th / 2) * cos) / L + 0.5
            colorAt(parsed, f, col)
            r += col[0]
            g += col[1]
            b += col[2]
            a += col[3]
          }
          const o = (j * nx + i) * 4
          raw[o] = r / SUBSAMPLES
          raw[o + 1] = g / SUBSAMPLES
          raw[o + 2] = b / SUBSAMPLES
          raw[o + 3] = a / SUBSAMPLES
        }
      }
      // Gaussian blur, rows then columns, transparent outside the box (as the CSS filter).
      const R = (kernel.length - 1) / 2
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          let r = 0
          let g = 0
          let b = 0
          let a = 0
          for (let k = -R; k <= R; k++) {
            const x = i + k
            if (x < 0 || x >= nx) continue
            const wgt = kernel[k + R]
            const o = (j * nx + x) * 4
            r += raw[o] * wgt
            g += raw[o + 1] * wgt
            b += raw[o + 2] * wgt
            a += raw[o + 3] * wgt
          }
          const o = (j * nx + i) * 4
          tmp[o] = r
          tmp[o + 1] = g
          tmp[o + 2] = b
          tmp[o + 3] = a
        }
      }
      const data = image.data
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          let r = 0
          let g = 0
          let b = 0
          let a = 0
          for (let k = -R; k <= R; k++) {
            const y = j + k
            if (y < 0 || y >= ny) continue
            const wgt = kernel[k + R]
            const o = (y * nx + i) * 4
            r += tmp[o] * wgt
            g += tmp[o + 1] * wgt
            b += tmp[o + 2] * wgt
            a += tmp[o + 3] * wgt
          }
          const o = (j * nx + i) * 4
          // ImageData is not premultiplied.
          if (a > 0.0001) {
            data[o] = Math.round((r / a) * 255)
            data[o + 1] = Math.round((g / a) * 255)
            data[o + 2] = Math.round((b / a) * 255)
          } else {
            data[o] = data[o + 1] = data[o + 2] = 0
          }
          data[o + 3] = Math.round(a * 255)
        }
      }
      ctx!.putImageData(image, 0, 0)
    }

    const phaseNow = () => (still ? stillPhase : (Date.now() % AURORA_LOOP_MS) / AURORA_LOOP_MS)

    function frame(now: number) {
      if (!running) return
      if (now - lastDraw >= FRAME_MS - 2) {
        lastDraw = now
        paint(phaseNow())
      }
      frameId = requestAnimationFrame(frame)
    }
    function start() {
      if (running || !sized || !active || !visible || still) return
      running = true
      lastDraw = 0
      frameId = requestAnimationFrame(frame)
    }
    function stop() {
      running = false
      cancelAnimationFrame(frameId)
    }
    function fit() {
      w = host!.clientWidth
      h = host!.clientHeight
      if (w === 0 || h === 0) return
      nx = Math.max(2, Math.ceil(w / CELL))
      ny = Math.max(2, Math.ceil(h / CELL))
      canvas!.width = nx
      canvas!.height = ny
      raw = new Float32Array(nx * ny * 4)
      tmp = new Float32Array(nx * ny * 4)
      kernel = gaussian(blurPx / (w / nx))
      image = ctx!.createImageData(nx, ny)
      sized = true
      paint(phaseNow())
      start()
    }

    const ro = new ResizeObserver(fit)
    ro.observe(host)
    const stopWatching = observeScreenActiveReleasing(
      canvas,
      (a) => {
        active = a
        if (a) start()
        else stop()
      },
      fit,
    )
    // A grid of swatches runs only the ones on the screen.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) start()
      else stop()
    })
    io.observe(host)
    return () => {
      stop()
      ro.disconnect()
      io.disconnect()
      stopWatching()
    }
  }, [parsed, light, swatch])

  return (
    <div ref={hostRef} className={`hero-aurora-layer${light ? ' hero-aurora-layer--light' : ''}`}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  )
}

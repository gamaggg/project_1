'use client'

import { useEffect, useRef } from 'react'

// Живой фон слайдов «Мой год» (05.12.2026, по образцу итогов года у музыкальных сервисов). Каждый слайд начинается
// с чёрного: сначала неоном загорается контур мотива, потом в него заливается цвет, дальше мотив медленно живёт.
// У каждого слайда свой мотив, чтобы не повторяться: лучи, круги на воде, арки, волны, туннель из шестиугольников,
// прожектор, пузырьки, соты (только у секторов), полосы света, сияние. Все движения медленные — фон, а не аттракцион.
// Шестиугольники всегда правильные, плоский верх, как сектор на карте (.hex-aspect.hex-shape).

export type StoryBgVariant = 'rays' | 'ripples' | 'arcs' | 'waves' | 'tunnel' | 'spot' | 'bubbles' | 'honey' | 'stripes' | 'aurora'

type Rgb = [number, number, number]
const toRgb = (c: string): Rgb => {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const css = (c: Rgb, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a))})`
const clamp01 = (k: number) => Math.min(1, Math.max(0, k))
const easeOut = (k: number) => 1 - Math.pow(1 - clamp01(k), 3)
const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]

type Scene = {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  t: number
  // 0…1: насколько залит цвет; neon — сила неонового контура в начале.
  fill: number
  neon: number
  base: Rgb
  light: Rgb
}

function hexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i
    const x = cx + r * Math.cos(a)
    const y = cy + r * Math.sin(a)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

// Неоновая обводка текущего пути.
function neonStroke(s: Scene, alpha: number, width = 3) {
  if (alpha <= 0.01) return
  const { ctx } = s
  ctx.save()
  ctx.shadowColor = css(s.light)
  ctx.shadowBlur = 24
  ctx.lineWidth = width
  ctx.strokeStyle = css(mix(s.light, WHITE, 0.45), alpha)
  ctx.stroke()
  ctx.restore()
}

// Фон под мотивом: от тёмного сверху к цвету снизу.
function wash(s: Scene, top = 0.7, bottom = 0) {
  const { ctx, w, h, fill } = s
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, css(mix(s.base, BLACK, top), fill))
  g.addColorStop(1, css(mix(s.base, BLACK, bottom), fill))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

function glow(s: Scene, x: number, y: number, r: number, c: Rgb, a: number) {
  const g = s.ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, css(c, a))
  g.addColorStop(1, css(c, 0))
  s.ctx.fillStyle = g
  s.ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

const DRAW: Record<StoryBgVariant, (s: Scene) => void> = {
  // Заставка и финал: вспышка с лучами, медленно вращается.
  rays(s) {
    const { ctx, w, h, t, fill } = s
    wash(s, 0.85, 0.35)
    const cx = w / 2
    const cy = h * 0.44
    const R = Math.hypot(w, h)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    // Лучи светлые и негромкие: каждый — широкий еле заметный слой и узкий чуть ярче, края мягкие.
    const N = 22
    const tint = mix(s.light, WHITE, 0.7)
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + t * 0.03
      const base = (i % 3 === 0 ? 0.06 : 0.035) * (0.85 + 0.15 * Math.sin(t * 0.6 + i))
      for (const [k, alpha] of [[1.8, 0.05], [1, 0.08]] as const) {
        const wid = base * k
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(cx + Math.cos(a - wid) * R, cy + Math.sin(a - wid) * R)
        ctx.lineTo(cx + Math.cos(a + wid) * R, cy + Math.sin(a + wid) * R)
        ctx.closePath()
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.65)
        g.addColorStop(0, css(tint, alpha * 2.2 * fill + 0.25 * s.neon))
        g.addColorStop(0.4, css(tint, alpha * fill))
        g.addColorStop(1, css(tint, 0))
        ctx.fillStyle = g
        ctx.fill()
      }
    }
    ctx.restore()
    glow(s, cx, cy, Math.min(w, h) * 0.6, mix(s.light, WHITE, 0.6), 0.45 * Math.max(fill, s.neon))
  },

  // Уловы: круги на воде от поплавка, вид немного сверху.
  ripples(s) {
    const { ctx, w, h, t, fill } = s
    wash(s, 0.75, 0.1)
    const cx = w / 2
    const cy = h * 0.66
    const maxR = w * 1.25
    const N = 7
    for (let k = 0; k < N; k++) {
      const p = (t * 0.07 + k / N) % 1
      const r = 8 + p * maxR
      const a = (1 - p) * (1 - p)
      ctx.beginPath()
      ctx.ellipse(cx, cy, r, r * 0.42, 0, 0, Math.PI * 2)
      ctx.lineWidth = 10 + 26 * p
      ctx.strokeStyle = css(mix(s.light, WHITE, 0.25), 0.4 * a * fill)
      ctx.stroke()
      ctx.lineWidth = 2
      ctx.strokeStyle = css(mix(s.light, WHITE, 0.7), 0.3 * a * fill)
      ctx.stroke()
    }
    glow(s, cx, cy, w * 0.5, mix(s.light, WHITE, 0.3), 0.45 * fill)
    ctx.beginPath()
    ctx.ellipse(cx, cy, w * 0.18, w * 0.18 * 0.42, 0, 0, Math.PI * 2)
    neonStroke(s, s.neon)
  },

  // Первый улов: вложенные арки-двери, дышат.
  arcs(s) {
    const { ctx, w, h, t, fill } = s
    wash(s, 0.85, 0.4)
    const N = 9
    const breathe = 1 + Math.sin(t * 0.5) * 0.025
    for (let i = 0; i < N; i++) {
      const k = 1 - i / N // 1 — самая большая
      const aw = w * (0.3 + 0.95 * k) * breathe
      const ah = h * (0.25 + 0.8 * k) * breathe
      const x = (w - aw) / 2
      const y = h - ah
      const r = aw / 2
      ctx.beginPath()
      ctx.moveTo(x, h + 2)
      ctx.lineTo(x, y + r)
      ctx.arc(w / 2, y + r, r, Math.PI, 0)
      ctx.lineTo(x + aw, h + 2)
      ctx.closePath()
      const lit = mix(mix(BLACK, s.base, 0.35 + 0.65 * k), mix(s.light, WHITE, 0.2), Math.max(0, 0.6 - k))
      const g = ctx.createLinearGradient(0, y, 0, h)
      g.addColorStop(0, css(mix(lit, WHITE, 0.25), fill))
      g.addColorStop(1, css(mix(lit, BLACK, 0.35), fill))
      ctx.fillStyle = g
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = css(mix(s.light, WHITE, 0.7), 0.16 * fill)
      ctx.stroke()
      if (i === N - 3) neonStroke(s, s.neon)
    }
  },

  // Месяцы: слои волн снизу, текут вбок.
  waves(s) {
    const { ctx, w, h, t, fill } = s
    wash(s, 0.85, 0.5)
    const N = 7
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1) // 0 — дальняя
      const y0 = h * (0.38 + 0.09 * i)
      const amp = 14 + 16 * k
      const len = w * (0.9 + 0.3 * (1 - k))
      const ph = t * (0.25 + 0.12 * k) * (i % 2 ? 1 : -1) + i
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, y0 + Math.sin((x / len) * Math.PI * 2 + ph) * amp)
      ctx.lineTo(w, h)
      ctx.closePath()
      const lit = mix(mix(BLACK, s.base, 0.45 + 0.4 * k), mix(s.light, WHITE, 0.25), k * 0.45)
      const g = ctx.createLinearGradient(0, y0 - amp, 0, y0 + h * 0.2)
      g.addColorStop(0, css(mix(lit, WHITE, 0.2), fill))
      g.addColorStop(1, css(lit, fill))
      ctx.fillStyle = g
      ctx.fill()
      if (i === 0) neonStroke(s, s.neon)
    }
  },

  // Виды рыбы: туннель из шестиугольников, камера летит вперёд.
  tunnel(s) {
    const { ctx, w, h, t, fill } = s
    const cx = w / 2
    const cy = h / 2
    const R = Math.hypot(w, h) * 0.95
    const phase = (t * 0.16) % 1
    for (let i = 0; i < 18; i++) {
      const sc = Math.pow(0.82, i + 1 - phase)
      const r = R * sc
      if (r < 4) continue
      const near = Math.pow(sc, 0.55)
      const lit = mix(mix(BLACK, s.base, Math.min(1, near * 1.35)), mix(s.light, WHITE, 0.35), Math.max(0, near - 0.55) * 1.6)
      const g = ctx.createLinearGradient(0, cy - r, 0, cy + r)
      g.addColorStop(0, css(mix(lit, BLACK, 0.55), fill))
      g.addColorStop(0.62, css(lit, fill))
      g.addColorStop(1, css(mix(lit, WHITE, 0.4 * near), fill))
      hexPath(ctx, cx, cy, r)
      ctx.fillStyle = g
      ctx.fill()
      ctx.save()
      ctx.shadowColor = css(mix(s.light, WHITE, 0.3), 0.9 * fill)
      ctx.shadowBlur = 18 * near + 4
      ctx.lineWidth = Math.max(1.2, 5 * near)
      ctx.strokeStyle = css(mix(s.light, WHITE, 0.55), (0.12 + 0.55 * near) * fill)
      ctx.stroke()
      ctx.restore()
    }
    glow(s, cx, cy, Math.min(w, h) * 0.32, BLACK, 0.85 * fill)
    hexPath(ctx, cx, cy, Math.min(w, h) * (0.28 + 0.1 * easeOut(t / 0.9)))
    neonStroke(s, s.neon)
  },

  // Улов года: прожектор сверху и мягкие огоньки.
  spot(s) {
    const { ctx, w, h, t, fill } = s
    wash(s, 0.92, 0.6)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    // Луч строго сверху вниз по центру, симметричный; только чуть «дышит» по ширине.
    const spread = w * (0.55 + 0.03 * Math.sin(t * 0.5))
    ctx.beginPath()
    ctx.moveTo(w * 0.42, -10)
    ctx.lineTo(w * 0.58, -10)
    ctx.lineTo(w / 2 + spread, h * 0.95)
    ctx.lineTo(w / 2 - spread, h * 0.95)
    ctx.closePath()
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, css(mix(s.light, WHITE, 0.5), 0.5 * fill + 0.4 * s.neon))
    g.addColorStop(1, css(s.light, 0.04 * fill))
    ctx.fillStyle = g
    ctx.fill()
    for (let i = 0; i < 16; i++) {
      const x = ((i * 0.618034 + 0.13) % 1) * w + Math.sin(t * 0.4 + i) * 12 // равномерно по ширине
      const y = h - (((t * 0.025 + i / 16) % 1) * h * 1.1)
      glow(s, x, y, 10 + (i % 4) * 8, mix(s.light, WHITE, 0.4), 0.35 * fill)
    }
    ctx.restore()
    glow(s, w / 2, h * 0.92, w * 0.6, mix(s.light, WHITE, 0.3), 0.35 * fill)
  },

  // Лайки: тёплые пузырьки поднимаются.
  bubbles(s) {
    const { ctx, w, h, t, fill } = s
    wash(s, 0.6, 0)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 22; i++) {
      const size = 14 + ((i * 37) % 60)
      const speed = 0.03 + (i % 5) * 0.008
      const x = ((i * 61) % 100) / 100 * w + Math.sin(t * 0.6 + i * 1.7) * 18
      const y = h + size - (((t * speed + i / 22) % 1) * (h + size * 2))
      glow(s, x, y, size, mix(s.light, WHITE, 0.35), (0.28 + (i % 3) * 0.1) * fill)
      ctx.beginPath()
      ctx.arc(x, y, size * 0.55, 0, Math.PI * 2)
      ctx.lineWidth = 1.5
      ctx.strokeStyle = css(mix(s.light, WHITE, 0.6), 0.25 * fill + 0.6 * s.neon * (i % 4 === 0 ? 1 : 0))
      ctx.stroke()
    }
    ctx.restore()
  },

  // Сектора: соты, ячейки по очереди загораются волной от центра.
  honey(s) {
    const { ctx, w, h, t, fill } = s
    wash(s, 0.85, 0.45)
    const r = 34
    const dx = r * 1.5
    const dy = r * Math.sqrt(3)
    const cx = w / 2
    const cy = h / 2
    for (let col = -1; col * dx < w + r; col++) {
      for (let row = -1; row * dy < h + r; row++) {
        const x = col * dx
        const y = row * dy + (col % 2 ? dy / 2 : 0)
        const d = Math.hypot(x - cx, y - cy) / Math.hypot(cx, cy)
        const wave = 0.5 + 0.5 * Math.sin(t * 1.1 - d * 7)
        hexPath(ctx, x, y, r - 3)
        ctx.fillStyle = css(mix(s.base, mix(s.light, WHITE, 0.5), wave * 0.45), (0.25 + 0.35 * wave) * fill)
        ctx.fill()
        ctx.lineWidth = 1.5
        ctx.strokeStyle = css(mix(s.light, WHITE, 0.7), (0.08 + 0.14 * wave) * fill + (d < 0.12 ? s.neon : 0))
        ctx.stroke()
      }
    }
    glow(s, cx, cy, Math.min(w, h) * 0.5, BLACK, 0.35 * fill)
  },

  // Место в городе: косые полосы света медленно скользят.
  stripes(s) {
    const { ctx, w, h, t, fill } = s
    wash(s, 0.85, 0.45)
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.rotate(-0.42)
    const span = Math.hypot(w, h)
    const step = 120
    const off = (t * 14) % step
    for (let x = -span; x < span; x += step) {
      const g = ctx.createLinearGradient(x + off, 0, x + off + step * 0.6, 0)
      g.addColorStop(0, css(s.base, 0))
      g.addColorStop(0.5, css(mix(s.light, WHITE, 0.6), 0.16 * fill))
      g.addColorStop(1, css(s.base, 0))
      ctx.fillStyle = g
      ctx.fillRect(x + off, -span, step * 0.6, span * 2)
    }
    ctx.beginPath()
    ctx.moveTo(-span, 0)
    ctx.lineTo(span, 0)
    neonStroke(s, s.neon, 2.5)
    ctx.restore()
    glow(s, w / 2, h * 0.4, w * 0.7, mix(s.light, WHITE, 0.3), 0.3 * fill)
  },

  // Рыбацкий характер: ленты сияния, плавно колышутся.
  aurora(s) {
    const { ctx, w, h, t, fill } = s
    wash(s, 0.9, 0.55)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let b = 0; b < 4; b++) {
      const y0 = h * (0.3 + b * 0.14)
      ctx.beginPath()
      for (let x = -10; x <= w + 10; x += 10) {
        const y = y0 + Math.sin(x / (w * 0.45) + t * (0.35 + b * 0.07) + b * 2) * h * 0.06 + Math.sin(x / (w * 0.2) - t * 0.5) * 8
        if (x === -10) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.lineWidth = 60 - b * 8
      ctx.strokeStyle = css(mix(s.light, b % 2 ? WHITE : s.base, 0.25), 0.22 * fill)
      ctx.stroke()
      ctx.lineWidth = 3
      ctx.strokeStyle = css(mix(s.light, WHITE, 0.7), 0.14 * fill + (b === 1 ? s.neon : 0))
      ctx.stroke()
    }
    ctx.restore()
  },
}

export function StoryBg({ variant, color, glow: glowColor }: { variant: StoryBgVariant; color: string; glow: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const base = toRgb(color)
    const light = toRgb(glowColor)
    let raf = 0
    let w = 0
    let h = 0
    const resize = () => {
      // Фон мягкий (градиенты, свечение): 1.5× хватает и на ретине, а пикселей на 44% меньше, чем при 2×.
      const dpr = Math.min(1.5, window.devicePixelRatio || 1)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)
    const t0 = performance.now()
    let lastDrawn = 0
    const frame = (now: number) => {
      const t = still ? 6 : (now - t0) / 1000
      // Проявление (первые 1.6 с) — каждый кадр, дальше фон медленный: ~30 кадров в секунду (бережём слабые телефоны
      // и экраны 120 Гц).
      if (!still && t > 1.6 && now - lastDrawn < 1000 / 30 - 1) {
        raf = requestAnimationFrame(frame)
        return
      }
      lastDrawn = now
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, w, h)
      // 0…0.5 с — неоновый контур в темноте, 0.35…1.4 с — заливается цвет.
      const neon = easeOut(t / 0.5) * (1 - easeOut((t - 0.9) / 0.8))
      const fill = easeOut((t - 0.35) / 1.05)
      DRAW[variant]({ ctx, w, h, t, fill, neon, base, light })
      if (!still) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [variant, color, glowColor])

  return <canvas ref={ref} className="ny-v2-tunnel" aria-hidden />
}

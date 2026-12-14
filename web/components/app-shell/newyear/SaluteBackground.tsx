'use client'

import { useEffect, useRef } from 'react'
import { observeScreenActiveReleasing } from '@/lib/observeScreenActive'

// «Салют в полночь» (Новый год, 150 ⭐, 04.12.2026; 05.12 — сцены вместо голого неба): живой фон шапки профиля.
// Ночное небо со звёздами, идёт снег, ракеты взлетают и раскрываются шаром искр, искры падают и гаснут, небо
// вспыхивает цветом залпа. Внизу — сцена пресета:
//   «Город»      — силуэты домов с тёплыми окнами (окна иногда гаснут и зажигаются), башня с мигающим огоньком;
//   «Набережная» — вода с отражением салюта, фонари вдоль берега, колесо обозрения и ёлка с гирляндой;
//   «Зимний лес» — заснеженные холмы и ели, над ними холодное сияние.
// Холст 2D, а не WebGL: искр немного, слабому телефону так проще; сцена рисуется один раз в отдельный холст и
// дальше только накладывается. Как и другие живые фоны: вне экрана стоит (через 10 с отдаёт память), при
// «уменьшении движения» и в `frozen` рисует один кадр с раскрытыми шарами.

export type SalutePreset = 'city' | 'embankment' | 'forest'

export const SALUTE_PRESETS: { id: SalutePreset; ru: string; en: string; ka: string }[] = [
  { id: 'city', ru: 'Город', en: 'City', ka: 'ქალაქი' },
  { id: 'embankment', ru: 'Набережная', en: 'Embankment', ka: 'სანაპირო' },
  { id: 'forest', ru: 'Зимний лес', en: 'Winter forest', ka: 'ზამთრის ტყე' },
]

type Palette = { sky: [string, string, string]; sparks: string[]; ground: string; glow: string }
const PALETTES: Record<SalutePreset, Palette> = {
  // Золото и красный над тёмно-синим городом.
  city: { sky: ['#0B1230', '#121B45', '#2A1A3A'], sparks: ['#FFD25E', '#FF6B4A', '#FFF2C4', '#FF3B30'], ground: '#060914', glow: '#FFB45E' },
  // Всё подряд над морем.
  embankment: { sky: ['#0A1030', '#141A48', '#1E2C5C'], sparks: ['#FF4FA3', '#FFD25E', '#38E1A0', '#5AA9FF', '#C77DFF'], ground: '#03050C', glow: '#8FD3FF' },
  // Голубое и белое, небо холоднее, снег светлый.
  forest: { sky: ['#06142B', '#0B2445', '#123A5A'], sparks: ['#BFE3FF', '#7CC4FF', '#FFFFFF', '#9FA8FF', '#7DFFCF'], ground: '#0C1A2C', glow: '#7DFFCF' },
}

const isPreset = (p: string): p is SalutePreset => p in PALETTES

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; r: number }
type Rocket = { x: number; y: number; vy: number; top: number; color: string }
type Flake = { x: number; y: number; r: number; v: number; d: number }
type Star = { x: number; y: number; r: number; p: number }
type Win = { x: number; y: number; w: number; h: number; on: boolean; t: number }

// Повторяемые «случайные» числа: сцена у одного размера всегда одна и та же.
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Где у сцены «горизонт»: ниже него салют не рвётся, оттуда взлетают ракеты.
const HORIZON: Record<SalutePreset, number> = { city: 0.7, embankment: 0.74, forest: 0.72 }

function fir(c: CanvasRenderingContext2D, x: number, base: number, hgt: number, fill: string, snow: string | null) {
  const w = hgt * 0.42
  c.fillStyle = fill
  for (let i = 0; i < 3; i++) {
    const top = base - hgt + (i * hgt) / 3.4
    const bw = w * (0.55 + i * 0.25)
    c.beginPath()
    c.moveTo(x, top)
    c.lineTo(x + bw, top + hgt * 0.42)
    c.lineTo(x - bw, top + hgt * 0.42)
    c.closePath()
    c.fill()
    if (snow) {
      c.fillStyle = snow
      c.beginPath()
      c.moveTo(x, top)
      c.lineTo(x + bw * 0.45, top + hgt * 0.16)
      c.lineTo(x - bw * 0.45, top + hgt * 0.16)
      c.closePath()
      c.fill()
      c.fillStyle = fill
    }
  }
  c.fillRect(x - hgt * 0.035, base - hgt * 0.08, hgt * 0.07, hgt * 0.08)
}

// Сцена пресета в отдельный холст (рисуется при смене размера). Окна города — отдельно: они мигают.
function paintScene(preset: SalutePreset, pal: Palette, w: number, h: number, dpr: number) {
  const layer = document.createElement('canvas')
  layer.width = Math.round(w * dpr)
  layer.height = Math.round(h * dpr)
  const c = layer.getContext('2d')!
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  const r = rng(Math.round(w) * 31 + Math.round(h))
  const hz = h * HORIZON[preset]
  const wins: Win[] = []
  const bulbs: { x: number; y: number; color: string; p: number }[] = []
  let beacon: { x: number; y: number } | null = null

  if (preset === 'city') {
    // Дальний ряд — светлее и ниже, ближний — тёмный и выше.
    for (const [shade, minH, maxH, step] of [
      ['#141B3A', 0.1, 0.24, 18],
      [pal.ground, 0.14, 0.38, 24],
    ] as [string, number, number, number][]) {
      let x = -10
      while (x < w + 10) {
        const bw = step * (0.7 + r() * 0.9)
        const bh = h * (minH + r() * (maxH - minH))
        const top = hz + h * 0.06 - bh
        c.fillStyle = shade
        c.fillRect(x, top, bw - 2, h - top)
        if (r() < 0.25) c.fillRect(x + bw * 0.3, top - 6, bw * 0.3, 6)
        if (shade === pal.ground) {
          for (let wy = top + 5; wy < hz + h * 0.04; wy += 7) {
            for (let wx = x + 3; wx < x + bw - 6; wx += 6) {
              if (r() < 0.42) wins.push({ x: wx, y: wy, w: 2.6, h: 3.4, on: r() < 0.8, t: r() * 8 })
            }
          }
        }
        x += bw
      }
    }
    // Башня со шпилем и огоньком.
    const tx = w * (0.62 + r() * 0.2)
    const tTop = hz - h * 0.48
    c.fillStyle = pal.ground
    c.beginPath()
    c.moveTo(tx - 9, h)
    c.lineTo(tx - 6, tTop + h * 0.08)
    c.lineTo(tx - 2, tTop)
    c.lineTo(tx + 2, tTop)
    c.lineTo(tx + 6, tTop + h * 0.08)
    c.lineTo(tx + 9, h)
    c.closePath()
    c.fill()
    c.fillRect(tx - 0.8, tTop - h * 0.06, 1.6, h * 0.06)
    beacon = { x: tx, y: tTop - h * 0.06 }
    for (let wy = tTop + 10; wy < hz; wy += 8) wins.push({ x: tx - 1.5, y: wy, w: 3, h: 3.4, on: true, t: r() * 8 })
    // Снег на земле.
    c.fillStyle = 'rgba(220,232,255,0.16)'
    c.fillRect(0, hz + h * 0.06, w, h)
  } else if (preset === 'embankment') {
    // Дальний берег.
    c.fillStyle = '#0B1030'
    c.beginPath()
    c.moveTo(0, hz)
    for (let x = 0; x <= w; x += 10) c.lineTo(x, hz - h * 0.025 - Math.sin(x * 0.03) * h * 0.012 - r() * h * 0.008)
    c.lineTo(w, hz)
    c.closePath()
    c.fill()
    for (let x = 4; x < w; x += 5 + r() * 9) bulbs.push({ x, y: hz - h * 0.012 - r() * h * 0.02, color: '#FFD98A', p: r() * 6 })
    // Колесо обозрения.
    const cx = w * 0.84
    const rad = Math.min(h * 0.26, w * 0.16)
    const cy = hz - rad - h * 0.03
    c.strokeStyle = '#1D2550'
    c.lineWidth = 1.4
    c.beginPath()
    c.arc(cx, cy, rad, 0, Math.PI * 2)
    c.stroke()
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      c.beginPath()
      c.moveTo(cx, cy)
      c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad)
      c.stroke()
      bulbs.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad, color: ['#FF4FA3', '#5AA9FF', '#FFD25E'][i % 3], p: i * 0.5 })
    }
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(cx - rad * 0.5, hz)
    c.lineTo(cx, cy)
    c.lineTo(cx + rad * 0.5, hz)
    c.stroke()
    // Ёлка с гирляндой.
    const ex = w * 0.56
    const eh = h * 0.42
    fir(c, ex, hz, eh, '#0B2A22', null)
    for (let i = 0; i < 22; i++) {
      const k = (i + 1) / 23
      const side = i % 2 ? 1 : -1
      bulbs.push({ x: ex + side * eh * 0.42 * k * (0.55 + r() * 0.35), y: hz - eh + eh * k * 0.92, color: ['#FF3B30', '#FFD25E', '#38E1A0', '#5AA9FF'][i % 4], p: i * 0.7 })
    }
    bulbs.push({ x: ex, y: hz - eh - 2, color: '#FFE38A', p: 0 })
    // Набережная с фонарями.
    c.fillStyle = pal.ground
    c.fillRect(0, hz, w, h * 0.02)
    for (let x = 14; x < w; x += 46) {
      c.fillRect(x, hz - h * 0.09, 1.4, h * 0.09)
      bulbs.push({ x: x + 0.7, y: hz - h * 0.095, color: '#FFE7B0', p: -1 })
    }
  } else {
    // Холмы со снегом.
    const hill = (base: number, amp: number, color: string, f: number, ph: number) => {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w; x += 6) c.lineTo(x, base - Math.sin(x * f + ph) * amp - Math.sin(x * f * 2.3 + ph) * amp * 0.3)
      c.lineTo(w, h)
      c.closePath()
      c.fill()
    }
    hill(hz - h * 0.06, h * 0.05, '#16304C', 0.012, 1)
    for (let i = 0; i < Math.round(w / 16); i++) fir(c, r() * w, hz - h * 0.04 + r() * h * 0.03, h * (0.1 + r() * 0.08), '#0F2238', 'rgba(210,230,255,0.35)')
    hill(hz + h * 0.04, h * 0.04, '#1F3D5C', 0.02, 3)
    for (let i = 0; i < Math.round(w / 34); i++) fir(c, r() * w, hz + h * 0.07 + r() * h * 0.04, h * (0.2 + r() * 0.14), '#081626', 'rgba(230,242,255,0.6)')
    // Снег внизу.
    const snow = c.createLinearGradient(0, hz + h * 0.12, 0, h)
    snow.addColorStop(0, '#2E5274')
    snow.addColorStop(1, '#C9DDF2')
    hill(hz + h * 0.16, h * 0.03, '#2E5274', 0.016, 5)
    c.fillStyle = snow
    c.fillRect(0, hz + h * 0.2, w, h)
    // Домик с окном.
    const hx = w * 0.7
    const hy = hz + h * 0.14
    c.fillStyle = '#0A1626'
    c.fillRect(hx, hy - 12, 18, 12)
    c.beginPath()
    c.moveTo(hx - 3, hy - 12)
    c.lineTo(hx + 9, hy - 21)
    c.lineTo(hx + 21, hy - 12)
    c.closePath()
    c.fill()
    c.fillStyle = 'rgba(235,245,255,0.75)'
    c.fillRect(hx - 3, hy - 14, 24, 2)
    wins.push({ x: hx + 6, y: hy - 9, w: 5, h: 4, on: true, t: 0 })
  }
  return { layer, wins, bulbs, beacon }
}

export function SaluteBackground({ preset = 'city', frozen = false }: { preset?: string; frozen?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const id: SalutePreset = isPreset(preset) ? preset : 'city'
  const pal = PALETTES[id]

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const still = frozen || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let w = 0
    let h = 0
    let sparks: Spark[] = []
    let rockets: Rocket[] = []
    let flakes: Flake[] = []
    let stars: Star[] = []
    let scene: ReturnType<typeof paintScene> | null = null
    let flash = 0
    let flashColor = pal.sparks[0]
    let nextLaunch = 0
    let frame = 0
    let running = false
    let active = true
    let last = 0
    let time = 0
    const hzK = HORIZON[id]
    const pick = () => pal.sparks[(Math.random() * pal.sparks.length) | 0]

    function fit() {
      w = canvas!.clientWidth
      h = canvas!.clientHeight
      if (!w || !h) return
      canvas!.width = Math.round(w * dpr)
      canvas!.height = Math.round(h * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      const r = rng(Math.round(w) * 7 + Math.round(h) * 3)
      stars = Array.from({ length: Math.round((w * h) / 1400) }, () => ({ x: r() * w, y: r() * h * hzK * 0.85, r: 0.4 + r() * 0.9, p: r() * 6 }))
      flakes = Array.from({ length: Math.round(w / (id === 'forest' ? 6 : 10)) }, () => ({ x: r() * w, y: r() * h, r: 0.6 + r() * 1.6, v: 10 + r() * 22, d: r() * 6 }))
      scene = paintScene(id, pal, w, h, dpr)
    }

    function burst(x: number, y: number, color: string, n = 46) {
      const second = Math.random() < 0.5 ? pick() : color
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.12
        const sp = (0.55 + Math.random() * 0.45) * Math.min(w, h) * 0.42
        const max = 1.1 + Math.random() * 0.7
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: max, max, color: i % 3 === 0 ? second : color, r: 1 + Math.random() * 0.9 })
      }
      flash = 1
      flashColor = color
    }

    function launch() {
      const x = w * (0.12 + Math.random() * 0.76)
      rockets.push({ x, y: h * hzK, vy: -h * (1.1 + Math.random() * 0.3), top: h * (0.14 + Math.random() * 0.26), color: pick() })
    }

    function drawScene() {
      if (!scene) return
      const c = ctx!
      const hz = h * hzK
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = 1
      const sky = c.createLinearGradient(0, 0, 0, hz)
      sky.addColorStop(0, pal.sky[0])
      sky.addColorStop(0.65, pal.sky[1])
      sky.addColorStop(1, pal.sky[2])
      c.fillStyle = sky
      c.fillRect(0, 0, w, h)
      // Зимний лес: холодное сияние.
      if (id === 'forest') {
        const aur = c.createLinearGradient(0, h * 0.1, 0, h * 0.55)
        aur.addColorStop(0, 'rgba(125,255,207,0)')
        aur.addColorStop(0.5, `rgba(125,255,207,${0.1 + Math.sin(time * 0.4) * 0.04})`)
        aur.addColorStop(1, 'rgba(125,255,207,0)')
        c.fillStyle = aur
        c.beginPath()
        c.moveTo(0, h * 0.3)
        for (let x = 0; x <= w; x += 10) c.lineTo(x, h * 0.22 + Math.sin(x * 0.02 + time * 0.3) * h * 0.06)
        c.lineTo(w, h * 0.5)
        for (let x = w; x >= 0; x -= 10) c.lineTo(x, h * 0.42 + Math.sin(x * 0.018 + time * 0.25) * h * 0.05)
        c.closePath()
        c.fill()
      }
      // Звёзды мерцают.
      c.fillStyle = '#fff'
      for (const s of stars) {
        c.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.6 + s.p))
        c.fillRect(s.x, s.y, s.r, s.r)
      }
      // Отсвет залпа на небе.
      if (flash > 0.01) {
        c.globalAlpha = flash * 0.2
        c.fillStyle = flashColor
        c.fillRect(0, 0, w, hz)
      }
      // Искры — светом поверх неба.
      c.globalCompositeOperation = 'lighter'
      for (const s of sparks) {
        const k = Math.max(0, s.life / s.max)
        c.globalAlpha = k
        c.fillStyle = s.color
        c.beginPath()
        c.arc(s.x, s.y, s.r * (0.6 + k * 0.6), 0, Math.PI * 2)
        c.fill()
        c.globalAlpha = k * 0.35
        c.strokeStyle = s.color
        c.lineWidth = s.r * 0.8
        c.beginPath()
        c.moveTo(s.x, s.y)
        c.lineTo(s.x - s.vx * 0.05, s.y - s.vy * 0.05)
        c.stroke()
      }
      for (const r of rockets) {
        c.globalAlpha = 0.9
        c.fillStyle = '#FFF4D6'
        c.beginPath()
        c.arc(r.x, r.y, 1.6, 0, Math.PI * 2)
        c.fill()
        c.globalAlpha = 0.35
        c.strokeStyle = r.color
        c.lineWidth = 1.2
        c.beginPath()
        c.moveTo(r.x, r.y)
        c.lineTo(r.x, r.y + 16)
        c.stroke()
      }
      c.globalCompositeOperation = 'source-over'
      // Набережная: вода отражает небо с салютом.
      if (id === 'embankment') {
        const top = hz + h * 0.02
        const depth = h - top
        c.save()
        c.beginPath()
        c.rect(0, top, w, depth)
        c.clip()
        c.translate(0, top * 2)
        c.scale(1, -1)
        c.globalAlpha = 0.3
        c.drawImage(canvas!, 0, (top - depth) * dpr, w * dpr, depth * dpr, 0, top - depth, w, depth)
        c.restore()
        const water = c.createLinearGradient(0, top, 0, h)
        water.addColorStop(0, 'rgba(6,10,30,0.5)')
        water.addColorStop(1, 'rgba(2,4,12,0.92)')
        c.globalAlpha = 1
        c.fillStyle = water
        c.fillRect(0, top, w, depth)
      }
      // Сцена.
      c.globalAlpha = 1
      c.drawImage(scene.layer, 0, 0, w, h)
      // Окна: тёплый свет, изредка гаснут и зажигаются.
      for (const wn of scene.wins) {
        if (!still) {
          wn.t -= 1 / 60
          if (wn.t <= 0) {
            if (Math.random() < 0.3) wn.on = !wn.on
            wn.t = 3 + Math.random() * 9
          }
        }
        if (!wn.on) continue
        c.globalAlpha = 0.85
        c.fillStyle = pal.glow
        c.fillRect(wn.x, wn.y, wn.w, wn.h)
      }
      // Гирлянды и фонари.
      c.globalCompositeOperation = 'lighter'
      for (const b of scene.bulbs) {
        const k = b.p < 0 ? 1 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3 + b.p))
        c.globalAlpha = 0.25 * k
        c.fillStyle = b.color
        c.beginPath()
        c.arc(b.x, b.y, 4.5, 0, Math.PI * 2)
        c.fill()
        c.globalAlpha = k
        c.beginPath()
        c.arc(b.x, b.y, 1.3, 0, Math.PI * 2)
        c.fill()
      }
      if (scene.beacon) {
        const k = Math.sin(time * 4) > 0.3 ? 1 : 0.15
        c.globalAlpha = k
        c.fillStyle = '#FF3B30'
        c.beginPath()
        c.arc(scene.beacon.x, scene.beacon.y, 1.8, 0, Math.PI * 2)
        c.fill()
        c.globalAlpha = 0.3 * k
        c.beginPath()
        c.arc(scene.beacon.x, scene.beacon.y, 6, 0, Math.PI * 2)
        c.fill()
      }
      c.globalCompositeOperation = 'source-over'
      // Снег поверх всего.
      c.fillStyle = '#fff'
      for (const f of flakes) {
        c.globalAlpha = 0.35 + f.r * 0.25
        c.beginPath()
        c.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        c.fill()
      }
      c.globalAlpha = 1
    }

    function step(dt: number) {
      time += dt
      const g = h * 0.32
      for (const r of rockets) r.y += r.vy * dt
      rockets = rockets.filter((r) => {
        if (r.y <= r.top) {
          burst(r.x, r.y, r.color)
          return false
        }
        return true
      })
      for (const s of sparks) {
        s.vx *= 1 - 1.6 * dt
        s.vy = s.vy * (1 - 1.6 * dt) + g * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        s.life -= dt
      }
      sparks = sparks.filter((s) => s.life > 0)
      for (const f of flakes) {
        f.y += f.v * dt
        f.x += Math.sin(time * 0.8 + f.d) * 8 * dt
        if (f.y > h + 2) {
          f.y = -2
          f.x = Math.random() * w
        }
      }
      flash = Math.max(0, flash - dt * 2.5)
    }

    function tick(now: number) {
      if (!running) return
      frame = requestAnimationFrame(tick)
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      nextLaunch -= dt
      if (nextLaunch <= 0 && rockets.length < 3) {
        launch()
        nextLaunch = 0.55 + Math.random() * 0.9
      }
      step(dt)
      drawScene()
    }

    function stillFrame() {
      fit()
      sparks = []
      rockets = []
      burst(w * 0.3, h * 0.26, pal.sparks[0], 40)
      burst(w * 0.7, h * 0.18, pal.sparks[1], 46)
      burst(w * 0.52, h * 0.4, pal.sparks[2 % pal.sparks.length], 34)
      step(0.35)
      flash = 0.3
      drawScene()
    }

    function start() {
      if (running || !active || document.hidden || still) return
      running = true
      last = 0
      frame = requestAnimationFrame(tick)
    }
    function stop() {
      running = false
      cancelAnimationFrame(frame)
    }

    fit()
    if (still) {
      stillFrame()
      const ro = new ResizeObserver(stillFrame)
      ro.observe(canvas)
      return () => ro.disconnect()
    }
    const ro = new ResizeObserver(fit)
    ro.observe(canvas)
    const stopObserving = observeScreenActiveReleasing(
      canvas,
      (on) => {
        active = on
        if (on) start()
        else stop()
      },
      () => {
        fit()
      },
    )
    const onVisibility = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVisibility)
    start()
    return () => {
      stop()
      ro.disconnect()
      stopObserving()
      document.removeEventListener('visibilitychange', onVisibility)
      scene = null
    }
  }, [id, pal, frozen])

  return <canvas ref={ref} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', background: `linear-gradient(${pal.sky[0]}, ${pal.sky[2]})` }} />
}

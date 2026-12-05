// Новогодние скины сектора (04.12.2026, Новый год в RANGE): рисуются вживую, как остальные анимированные
// (animatedSkins.ts): функция кладёт кадр t в рамку сектора, шестиугольник уже вырезан тем, кто зовёт.
// «Гирлянда» (150 ⭐) — провод с лампочками по краю сектора и провисший провод через середину; лампочки красные,
// золотые, зелёные и синие, огонёк бежит по кругу. Провод — в цвет сектора, лампочки свои: это гирлянда.
// «Ёлочная игрушка» (эксклюзив 12-го дня календаря) — три стеклянных шара на нитках качаются у верхнего края, по ним
// скользит блик, вокруг мерцают искры; шары в цвет сектора с золотыми колпачками.
// Оба продаются и выдаются только в дни события; купленный остаётся навсегда.
import type { AnimatedSkinDraw } from '@/lib/map/animatedSkins'

const TAU = Math.PI * 2
const BULBS = ['#FF3B30', '#FFC531', '#2BD47D', '#3B8BFF'] as const

function toRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex)
  if (!m) return null
  const n = parseInt(m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function rgba(hex: string, a: number) {
  const c = toRgb(hex)
  return c ? `rgba(${c[0]},${c[1]},${c[2]},${a})` : hex
}
// Цвет сектора, затемнённый на k (0 — как есть, 1 — чёрный): провод и нитки.
function shade(hex: string, k: number) {
  const c = toRgb(hex)
  if (!c) return hex
  return '#' + c.map((v) => Math.round(v * (1 - k)).toString(16).padStart(2, '0')).join('')
}
function lighten(hex: string, k: number) {
  const c = toRgb(hex)
  if (!c) return hex
  return '#' + c.map((v) => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join('')
}

// Мягкое свечение лампочки: рисуется один раз на цвет и потом только ставится.
const glowCache = new Map<string, HTMLCanvasElement>()
function glow(color: string): HTMLCanvasElement {
  let c = glowCache.get(color)
  if (!c) {
    c = document.createElement('canvas')
    c.width = c.height = 48
    const g = c.getContext('2d')!
    const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24)
    grad.addColorStop(0, rgba(color, 0.95))
    grad.addColorStop(0.3, rgba(color, 0.45))
    grad.addColorStop(1, rgba(color, 0))
    g.fillStyle = grad
    g.fillRect(0, 0, 48, 48)
    glowCache.set(color, c)
  }
  return c
}

// Углы шестиугольника с плоским верхом в рамке (0,0)–(w,h), с отступом внутрь.
function hexCorners(w: number, h: number, inset: number): [number, number][] {
  const cx = w / 2
  const cy = h / 2
  const rx = w / 2 - inset
  const ry = h / 2 - inset
  return [
    [cx - rx / 2, cy - ry],
    [cx + rx / 2, cy - ry],
    [cx + rx, cy],
    [cx + rx / 2, cy + ry],
    [cx - rx / 2, cy + ry],
    [cx - rx, cy],
  ]
}

// Провод, провисший между двумя точками (квадратичная кривая), и точки лампочек на нём.
function sag(a: [number, number], b: [number, number], drop: number, q: number): [number, number] {
  const mx = (a[0] + b[0]) / 2
  const my = (a[1] + b[1]) / 2 + drop
  const u = 1 - q
  return [u * u * a[0] + 2 * u * q * mx + q * q * b[0], u * u * a[1] + 2 * u * q * my + q * q * b[1]]
}

function bulb(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, on: number) {
  // Свечение под лампочкой — ярче, когда огонёк на ней.
  const gr = r * (3.2 + on * 2.4)
  ctx.globalAlpha = 0.25 + on * 0.75
  ctx.drawImage(glow(color), x - gr, y - gr, gr * 2, gr * 2)
  // Цоколь и сама лампочка (капля вниз).
  ctx.globalAlpha = 1
  ctx.fillStyle = '#3A3F47'
  ctx.fillRect(x - r * 0.45, y - r * 1.35, r * 0.9, r * 0.6)
  ctx.fillStyle = on > 0.5 ? lighten(color, 0.35 * on) : shade(color, 0.25 * (1 - on))
  ctx.beginPath()
  ctx.ellipse(x, y, r * 0.72, r, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.beginPath()
  ctx.ellipse(x - r * 0.25, y - r * 0.3, r * 0.18, r * 0.32, -0.4, 0, TAU)
  ctx.fill()
}

const garland: AnimatedSkinDraw = (ctx, w, h, t, color, seed = 0) => {
  const lw = Math.max(1, w * 0.012)
  const r = Math.max(1.6, w * 0.034)
  const wire = shade(color, 0.55)
  const corners = hexCorners(w, h, w * 0.07)
  // Огонёк бежит по кругу: у каждого соседа своя скорость и направление.
  const dir = seed < 0.5 ? 1 : -1
  const speed = 1.6 + seed * 0.8
  const pts: [number, number][] = []

  ctx.strokeStyle = wire
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.globalAlpha = 0.9
  // По краю: шесть провисающих отрезков от угла к углу, по 3 лампочки на каждом.
  for (let i = 0; i < 6; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % 6]
    const drop = h * 0.035
    ctx.beginPath()
    for (let k = 0; k <= 12; k++) {
      const [x, y] = sag(a, b, drop, k / 12)
      if (k === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    for (const q of [0.22, 0.5, 0.78]) pts.push(sag(a, b, drop, q))
  }
  // Через середину: два провисших провода от левого угла к правому, по 3 лампочки.
  const left = corners[5]
  const right = corners[2]
  for (const [drop, lift] of [
    [h * 0.16, -h * 0.2],
    [h * 0.12, h * 0.12],
  ] as const) {
    const a: [number, number] = [left[0] + w * 0.04, left[1] + lift]
    const b: [number, number] = [right[0] - w * 0.04, right[1] + lift]
    ctx.beginPath()
    for (let k = 0; k <= 16; k++) {
      const [x, y] = sag(a, b, drop, k / 16)
      if (k === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    for (const q of [0.25, 0.5, 0.75]) pts.push(sag(a, b, drop, q))
  }

  const n = pts.length
  const head = (((t * speed * dir) % n) + n) % n
  for (let i = 0; i < n; i++) {
    // Расстояние до бегущего огонька по кругу: рядом с ним лампочка горит ярче.
    let d = Math.abs(i - head)
    d = Math.min(d, n - d)
    const chase = Math.max(0, 1 - d / 2.2)
    // И тихое мерцание, у каждой лампочки своё.
    const twinkle = 0.5 + 0.5 * Math.sin(t * 2.3 + i * 1.7 + seed * 9)
    const on = Math.min(1, 0.25 + chase * 0.75 + twinkle * 0.2)
    const [x, y] = pts[i]
    bulb(ctx, x, y + r * 0.6, r, BULBS[i % 4], on)
  }
  ctx.globalAlpha = 1
}

// Шар: стекло в цвет сектора, тёмный край, блик сверху слева и бегущий отблеск.
function bauble(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, color: string, glint: number) {
  const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R)
  g.addColorStop(0, lighten(color, 0.55))
  g.addColorStop(0.55, color)
  g.addColorStop(1, shade(color, 0.45))
  ctx.fillStyle = g
  ctx.globalAlpha = 0.95
  ctx.beginPath()
  ctx.arc(x, y, R, 0, TAU)
  ctx.fill()
  // Поясок из точек.
  ctx.fillStyle = '#FFE08A'
  ctx.globalAlpha = 0.85
  for (let k = -3; k <= 3; k++) {
    const px = x + (k / 3.6) * R
    const py = y + R * 0.12 + Math.cos((k / 3.6) * Math.PI * 0.5) * R * 0.05
    ctx.beginPath()
    ctx.arc(px, py, R * 0.07, 0, TAU)
    ctx.fill()
  }
  // Постоянный блик.
  ctx.fillStyle = '#FFFFFF'
  ctx.globalAlpha = 0.75
  ctx.beginPath()
  ctx.ellipse(x - R * 0.38, y - R * 0.42, R * 0.16, R * 0.28, -0.6, 0, TAU)
  ctx.fill()
  // Отблеск, скользящий по стеклу.
  const a = -2.6 + glint * 2.2
  ctx.globalAlpha = 0.5 * Math.sin(Math.PI * glint)
  ctx.lineWidth = R * 0.14
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(x, y, R * 0.78, a, a + 0.45)
  ctx.stroke()
  // Колпачок с петелькой.
  ctx.globalAlpha = 1
  const capW = R * 0.5
  const cg = ctx.createLinearGradient(x - capW / 2, 0, x + capW / 2, 0)
  cg.addColorStop(0, '#B98A1E')
  cg.addColorStop(0.5, '#FFE08A')
  cg.addColorStop(1, '#A87B16')
  ctx.fillStyle = cg
  ctx.fillRect(x - capW / 2, y - R - R * 0.22, capW, R * 0.3)
  ctx.strokeStyle = '#C9A040'
  ctx.lineWidth = Math.max(0.8, R * 0.07)
  ctx.beginPath()
  ctx.arc(x, y - R - R * 0.3, R * 0.12, 0, TAU)
  ctx.stroke()
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.fill()
}

const SPARKS = Array.from({ length: 9 }, (_, i) => ({ x: ((i * 0.37 + 0.11) % 0.8) + 0.1, y: ((i * 0.53 + 0.2) % 0.7) + 0.22, p: i * 0.71 }))

const ornament: AnimatedSkinDraw = (ctx, w, h, t, color, seed = 0) => {
  const top = h * 0.02
  const lw = Math.max(0.8, w * 0.008)
  // Три шара: слева, в середине пониже, справа; качаются как маятники, у каждого свой ход.
  const balls = [
    { x: 0.32, len: 0.36, R: 0.13, ph: 0 },
    { x: 0.52, len: 0.55, R: 0.16, ph: 1.9 },
    { x: 0.71, len: 0.3, R: 0.11, ph: 3.7 },
  ]
  // Искры за шарами.
  ctx.fillStyle = '#FFFFFF'
  for (const s of SPARKS) {
    const k = 0.5 + 0.5 * Math.sin(t * 2.1 + s.p * 3 + seed * 7)
    ctx.globalAlpha = 0.15 + k * 0.7
    sparkle(ctx, s.x * w, s.y * h, w * (0.012 + k * 0.016))
  }
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i]
    const ax = b.x * w
    const L = b.len * h
    const R = b.R * w
    const swing = Math.sin(t * (1.1 + i * 0.13) + b.ph + seed * 5) * 0.11
    const x = ax + Math.sin(swing) * L
    const y = top + Math.cos(swing) * L
    // Нитка.
    ctx.globalAlpha = 0.8
    ctx.strokeStyle = shade(color, 0.5)
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(ax, top)
    ctx.lineTo(x, y - R - R * 0.3)
    ctx.stroke()
    const glint = (((t * 0.35 + i * 0.33 + seed) % 1) + 1) % 1
    bauble(ctx, x, y, R, color, glint)
  }
  ctx.globalAlpha = 1
}

export const NEW_YEAR_ANIMATED_SKINS: Record<string, AnimatedSkinDraw> = {
  skin_ny_garland: garland,
  skin_ny_ornament: ornament,
}

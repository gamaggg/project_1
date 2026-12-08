// One slide of «Неделя в городе», drawn at 1080×1920. Pure markup with
// inline styles and flexbox only — the same component is rendered by the
// in-app player (scaled to the screen, everything coming in via `anim`) and
// by the server's image renderer for «Поделиться» (anim = 1), which
// understands only that subset of CSS. No hooks, no classes.
//
// 08.12.2026, new screens: every slide comes in top to bottom within
// ENTRANCE_MS — each block starts as the one above it settles, so the eye
// always has one thing to follow and nothing waits seconds behind another.
// Map, sector and battle sit on a real map (lib/recapMap.ts).

import type { ReactNode } from 'react'
import { busiestWindow, type SlideId, type WeekRecap } from '@/lib/recap'
import { recapMap } from '@/lib/recapMap'
import type { CityId } from '@/lib/data/city'
import type { Lang, TKey, TVars } from '@/lib/i18n/core'
import { nameInitials } from '@/lib/initials'

export const SLIDE_W = 1080
export const SLIDE_H = 1920
// How long a slide takes to come in (the player drives `anim` 0 → 1 over it).
export const ENTRANCE_MS = 2400

export type SlideEnv = {
  data: WeekRecap
  city: CityId
  lang: Lang
  t: (key: TKey, vars?: TVars) => string
  // 0 → 1 over the slide's entrance (ENTRANCE_MS): blocks come in, numbers count up, bars grow.
  anim: number
  // Where a photo comes from at a given box (an image-service URL in the
  // app, a pre-fetched data: URL on the server); null — leave it out.
  img: (url: string, w: number, h: number) => string | null
  logo: string | null
  fonts: { display: string; body: string }
  // The shared image carries the site's address at the bottom.
  branded?: boolean
  // In the app: a moving background layer (bubbles, drifting light) drawn
  // under the text. The still image has none.
  decor?: ReactNode
  // In the app on a phone: the whole screen in slide units (w×h), with the
  // 1080×1920 slide itself — every line of text — at (x, y) inside it, in
  // the safe area. The colour, glows and photo fill all of it, so the story
  // runs edge to edge instead of sitting in black bars. The still image has
  // none and is drawn exactly as before.
  canvas?: { w: number; h: number; x: number; y: number }
}

const YELLOW = '#FFE14D'
const CONTENT_W = 912

export const SLIDE_BG: Record<SlideId, string> = {
  intro: 'linear-gradient(165deg, #3B12E8 0%, #7A1CFF 55%, #B42BFF 100%)',
  map: 'linear-gradient(170deg, #06123A 0%, #0B2B7A 60%, #1557D6 100%)',
  species: 'linear-gradient(165deg, #B8001F 0%, #E3122B 55%, #FF5A3D 100%)',
  trophy: '#04382F',
  angler: 'linear-gradient(165deg, #C24A00 0%, #E85A00 50%, #FF9A3D 100%)',
  sector: 'linear-gradient(165deg, #6A00C8 0%, #9B00FF 50%, #E600C8 100%)',
  battle: 'linear-gradient(170deg, #12002E 0%, #3A0A6B 55%, #7A1CFF 100%)',
  time: 'linear-gradient(170deg, #0B1B4D 0%, #3B2BD9 60%, #7F8CFF 100%)',
  clans: 'linear-gradient(165deg, #063B22 0%, #0E9A4C 60%, #5BE08F 100%)',
  you: 'linear-gradient(165deg, #8A0050 0%, #E0156B 55%, #FF7AA8 100%)',
  final: 'linear-gradient(165deg, #FC5200 0%, #FF2E62 100%)',
}

const ease = (a: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, a)), 3)
const count = (v: number, anim: number) => Math.round(v * ease(anim))
const hh = (h: number) => `${String(h % 24).padStart(2, '0')}:00`
const SEC = ENTRANCE_MS / 1000

// Progress 0 → 1 of a block that starts `from` seconds into the entrance and takes `dur` seconds.
// Every block of every slide ends by SEC, so the still image (anim = 1) has all of it in place.
function at(env: SlideEnv, from: number, dur = 0.4) {
  return ease((env.anim * SEC - from) / dur)
}
// A block fading up into place.
function show(env: SlideEnv, from: number, dur = 0.4) {
  const p = at(env, from, dur)
  return { opacity: p, transform: `translateY(${Math.round((1 - p) * 30)}px)` }
}
// A small thing popping in (chips, badges).
function pop(env: SlideEnv, from: number, dur = 0.35) {
  const p = at(env, from, dur)
  return { opacity: p, transform: `scale(${(0.85 + 0.15 * p).toFixed(3)})` }
}

// The i-th item of a list fading up into place (the final card's tiles).
function reveal(anim: number, i: number, step: number, span: number) {
  const p = ease((anim - i * step) / span)
  return { opacity: p, transform: `translateY(${Math.round((1 - p) * 36)}px)` }
}

function dayRange(env: SlideEnv) {
  const f = new Intl.DateTimeFormat(env.lang, { day: 'numeric', month: 'short' })
  const a = new Date(`${env.data.weekStart}T12:00:00`)
  const b = new Date(`${env.data.weekEnd}T12:00:00`)
  return `${f.format(a)} – ${f.format(b)}`
}

// Short weekday names, Monday first (2026-09-28 was a Monday).
function weekdayNames(lang: Lang, style: 'short' | 'long'): string[] {
  const f = new Intl.DateTimeFormat(lang, { weekday: style, timeZone: 'UTC' })
  return Array.from({ length: 7 }, (_, i) => {
    const s = f.format(new Date(Date.UTC(2026, 8, 28 + i, 12)))
    return style === 'short' ? s.charAt(0).toUpperCase() + s.slice(1).replace('.', '') : s
  })
}

const cm = (env: SlideEnv) => (env.lang === 'en' ? 'cm' : env.lang === 'ka' ? 'სმ' : 'см')

function Frame({ id, env, children, photo }: { id: SlideId; env: SlideEnv; children: ReactNode; photo?: ReactNode }) {
  const c = env.canvas
  // A 1080×1920 background layer (the photo, the drifting light) scaled to
  // cover the whole canvas, centred.
  const cover = (node: ReactNode) => {
    if (!c) return node
    const k = Math.max(c.w / SLIDE_W, c.h / SLIDE_H)
    return (
      <div style={{ position: 'absolute', top: (c.h - SLIDE_H * k) / 2, left: (c.w - SLIDE_W * k) / 2, width: SLIDE_W, height: SLIDE_H, display: 'flex', transform: `scale(${k})`, transformOrigin: '0 0' }}>
        {node}
      </div>
    )
  }
  // Boxes by top + width + height, not by right/bottom: the image renderer
  // for «Поделиться» (satori) gave a box set by top and bottom no height at
  // all, so every slide's content collapsed into a heap under the kicker and
  // the footer was gone (02.11).
  const text = (
    <>
      <div style={{ position: 'absolute', top: 170, left: 84, width: SLIDE_W - 168, display: 'flex', color: YELLOW, fontSize: 38, fontWeight: 800, letterSpacing: 1 }}>
        {env.t('recap.kicker')} · {dayRange(env)}
      </div>
      <div style={{ position: 'absolute', top: 250, left: 84, width: SLIDE_W - 168, height: SLIDE_H - 250 - (env.branded ? 170 : 260), display: 'flex', flexDirection: 'column' }}>{children}</div>
      {env.branded && (
        <div style={{ position: 'absolute', left: 84, top: SLIDE_H - 90 - 66, width: SLIDE_W - 168, height: 66, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {env.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- shared markup for the image renderer
            <img src={env.logo} width={230} height={66} alt="" />
          ) : (
            <span style={{ fontSize: 40, fontWeight: 800 }}>RANGE</span>
          )}
          <span style={{ fontSize: 34, color: 'rgba(255,255,255,.75)' }}>catchrange.com</span>
        </div>
      )}
    </>
  )
  return (
    <div
      style={{
        width: c?.w ?? SLIDE_W,
        height: c?.h ?? SLIDE_H,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        background: SLIDE_BG[id],
        fontFamily: env.fonts.body,
        color: '#fff',
      }}
    >
      {/* A soft glow so the colour fields aren't flat. */}
      <div style={{ position: 'absolute', top: -260, right: -300, width: 900, height: 900, borderRadius: 450, background: 'radial-gradient(circle, rgba(255,255,255,.22), rgba(255,255,255,0) 70%)', display: 'flex' }} />
      <div style={{ position: 'absolute', bottom: -320, left: -280, width: 860, height: 860, borderRadius: 430, background: 'radial-gradient(circle, rgba(255,225,77,.18), rgba(255,225,77,0) 70%)', display: 'flex' }} />
      {!photo && cover(env.decor)}
      {photo && cover(photo)}
      {c ? <div style={{ position: 'absolute', top: c.y, left: c.x, width: SLIDE_W, height: SLIDE_H, display: 'flex' }}>{text}</div> : text}
    </div>
  )
}

function Title({ env, children, style }: { env: SlideEnv; children: ReactNode; style?: { opacity: number; transform: string } }) {
  return <div style={{ display: 'flex', fontSize: 88, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1, fontFamily: env.fonts.body, ...(style ?? show(env, 0)) }}>{children}</div>
}

function Sub({ env, children, from = 0.1 }: { env: SlideEnv; children: ReactNode; from?: number }) {
  return <div style={{ display: 'flex', fontSize: 42, fontWeight: 700, marginTop: 16, lineHeight: 1.25, color: 'rgba(255,255,255,.85)', ...show(env, from) }}>{children}</div>
}

function Avatar({ env, url, name, size, ring }: { env: SlideEnv; url: string | null; name: string | null; size: number; ring?: string }) {
  const src = url ? env.img(url, size * 2, size * 2) : null
  const border = ring ? `${Math.max(3, Math.round(size / 28))}px solid ${ring}` : 'none'
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- shared markup for the image renderer
    <img src={src} width={size} height={size} style={{ width: size, height: size, borderRadius: size / 2, objectFit: 'cover', border, flexShrink: 0 }} alt="" />
  ) : (
    <div style={{ width: size, height: size, borderRadius: size / 2, border, flexShrink: 0, background: 'rgba(255,255,255,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size / 2.6, fontWeight: 800 }}>
      {nameInitials(name ?? '?', 2)}
    </div>
  )
}

// A figure in a rounded chip: big number over a short label.
function Chip({ env, value, label, style }: { env: SlideEnv; value: string | number; label: string; style: { opacity: number; transform: string } }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, padding: '26px 10px', borderRadius: 36, background: 'rgba(0,0,0,.2)', ...style }}>
      <span style={{ fontFamily: env.fonts.display, fontSize: 76, lineHeight: 1 }}>{value}</span>
      <span style={{ fontSize: 32, fontWeight: 800, marginTop: 8, textAlign: 'center', color: 'rgba(255,255,255,.88)' }}>{label}</span>
    </div>
  )
}

// ——— 1. Intro: the week's catches and its pulse, day by day. ———
function Intro({ env }: { env: SlideEnv }) {
  const d = env.data
  const days = weekdayNames(env.lang, 'short')
  const peak = Math.max(1, ...d.weekdays)
  const species = d.more?.speciesTotal ?? 0
  return (
    <Frame id="intro" env={env}>
      <Title env={env}>{env.t('recap.introTitle', { cityIn: env.t(`recap.cityIn.${env.city}` as TKey) })}</Title>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 60 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 28, ...show(env, 0.15) }}>
          <span style={{ fontFamily: env.fonts.display, fontSize: 330, lineHeight: 0.85, color: YELLOW }}>{Math.round(d.catches * at(env, 0.15, 0.9))}</span>
          <span style={{ fontSize: 84, fontWeight: 800, marginBottom: 18 }}>{env.t('recap.introBig', { count: d.catches })}</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
        <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, color: 'rgba(255,255,255,.9)', ...show(env, 0.75) }}>{env.t('recap.pulseTitle')}</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 18, height: 340, marginTop: 24 }}>
          {d.weekdays.map((n, i) => {
            const p = at(env, 0.9 + i * 0.07, 0.45)
            return (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', flex: 1, height: 340 }}>
                <span style={{ fontSize: 32, fontWeight: 800, marginBottom: 10, opacity: n > 0 ? p : 0 }}>{n}</span>
                <div style={{ display: 'flex', width: '100%', height: Math.max(10, Math.round((n / peak) * 250 * p)), borderRadius: 16, background: n === peak ? YELLOW : 'rgba(255,255,255,.3)', opacity: p }} />
              </div>
            )
          })}
        </div>
        <div style={{ display: 'flex', gap: 18, marginTop: 14 }}>
          {days.map((name, i) => (
            <span key={i} style={{ display: 'flex', flex: 1, justifyContent: 'center', fontSize: 32, fontWeight: 800, color: 'rgba(255,255,255,.85)', opacity: at(env, 0.9 + i * 0.07, 0.45) }}>{name}</span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 20, marginTop: 50 }}>
          <Chip env={env} value={d.anglers} label={env.t('recap.chipAnglers', { count: d.anglers })} style={pop(env, 1.55)} />
          {species > 0 && <Chip env={env} value={species} label={env.t('recap.chipSpecies', { count: species })} style={pop(env, 1.65)} />}
          <Chip env={env} value={d.captures} label={env.t('recap.chipCaptures', { count: d.captures })} style={pop(env, 1.75)} />
        </div>
      </div>
    </Frame>
  )
}

// A map picture with the week's sectors drawn on it.
function MapBox({ env, src, w, h, children, style }: { env: SlideEnv; src: string | null; w: number; h: number; children: ReactNode; style?: object }) {
  return (
    <div style={{ display: 'flex', position: 'relative', width: w, height: h, borderRadius: 40, overflow: 'hidden', background: '#E8ECEF', ...style }}>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- shared markup for the image renderer
        <img src={src} width={w} height={h} style={{ position: 'absolute', top: 0, left: 0, width: w, height: h }} alt="" />
      )}
      {children}
    </div>
  )
}

// On the light map: the more fish, the hotter (deeper) the colour.
const heat = (n: number, top: number) => (n >= Math.max(10, top * 0.5) ? '#F0400F' : n >= Math.max(4, top * 0.15) ? '#FF8A2A' : '#FFC15E')
const HEX_EDGE = '#5A2200'
// Where a label of w × h goes beside a hex (its box b) on a map w0 × h0: the side that covers the fewest other
// hexes and stays on the map — right, left, above, below.
function besideHex(b: Box, w: number, h: number, w0: number, h0: number, others: Box[], gap = 18): { left: number; top: number } {
  const cy = (b.y0 + b.y1) / 2
  const cx = (b.x0 + b.x1) / 2
  const spots = [
    { left: b.x1 + gap, top: cy - h / 2 },
    { left: b.x0 - gap - w, top: cy - h / 2 },
    { left: cx - w / 2, top: b.y0 - gap - h },
    { left: cx - w / 2, top: b.y1 + gap },
  ]
  const hits = (q: { left: number; top: number }) => others.filter((o) => q.left < o.x1 && q.left + w > o.x0 && q.top < o.y1 && q.top + h > o.y0).length
  const inside = (q: { left: number; top: number }) => q.left >= 16 && q.top >= 16 && q.left + w <= w0 - 16 && q.top + h <= h0 - 16
  const best = spots.filter(inside).sort((a, c) => hits(a) - hits(c))[0] ?? spots[0]
  return { left: Math.round(Math.min(w0 - w - 16, Math.max(16, best.left))), top: Math.round(Math.min(h0 - h - 16, Math.max(16, best.top))) }
}
type Box = { x0: number; y0: number; x1: number; y1: number }
const boxOf = (points: string): Box => {
  const xy = points.split(' ').map((p) => p.split(',').map(Number))
  return { x0: Math.min(...xy.map((q) => q[0])), x1: Math.max(...xy.map((q) => q[0])), y0: Math.min(...xy.map((q) => q[1])), y1: Math.max(...xy.map((q) => q[1])) }
}

const MAP_W = CONTENT_W
const MAP_H = 900

function mapOfWeek(env: SlideEnv) {
  return recapMap(env.city, env.data.more!.map, MAP_W, MAP_H, { pad: 110, maxZoom: 15 })
}

// ——— 2. Where they fished: the week's sectors light up on the city's real map. ———
function MapSlide({ env }: { env: SlideEnv }) {
  const d = env.data
  const m = d.more!
  const map = mapOfWeek(env)
  const top = m.map[0]
  const step = Math.min(0.1, 1 / Math.max(1, m.map.length))
  const changed = m.map.filter((s) => s.claimed).length
  const share = top && d.catches ? Math.round((top.n / d.catches) * 100) : 0
  const tagText = top ? env.t('recap.mapTag', { count: top.n }) : ''
  const tagW = Math.round(tagText.length * 19 + 48)
  const tag = top ? besideHex(boxOf(map.hex(top.lat, top.lng)), tagW, 66, MAP_W, MAP_H, m.map.slice(1).map((s) => boxOf(map.hex(s.lat, s.lng)))) : { left: 0, top: 0 }
  return (
    <Frame id="map" env={env}>
      <Title env={env}>{env.t('recap.mapTitle')}</Title>
      <Sub env={env}>{env.t('recap.mapSub')}</Sub>
      <MapBox env={env} src={env.img(map.url, MAP_W, MAP_H)} w={MAP_W} h={MAP_H} style={{ marginTop: 40, opacity: at(env, 0.15) }}>
        <svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`} style={{ position: 'absolute', top: 0, left: 0 }}>
          {m.map
            .map((s, i) => ({ s, i }))
            .reverse()
            .map(({ s, i }) => (
              <polygon key={s.id} points={map.hex(s.lat, s.lng)} fill={heat(s.n, top.n)} fillOpacity={0.92 * at(env, 0.5 + i * step, 0.35)} stroke={HEX_EDGE} strokeOpacity={(i === 0 ? 0.9 : 0.45) * at(env, 0.5 + i * step, 0.35)} strokeWidth={i === 0 ? 5 : 3} strokeLinejoin="round" />
            ))}
        </svg>
        {top && (
          <div style={{ display: 'flex', position: 'absolute', left: tag.left, top: tag.top, width: tagW, height: 66, alignItems: 'center', justifyContent: 'center', borderRadius: 24, background: '#1B1530', color: '#fff', fontSize: 34, fontWeight: 800, ...pop(env, 1.5) }}>
            {tagText}
          </div>
        )}
      </MapBox>
      <div style={{ display: 'flex', gap: 20, marginTop: 'auto' }}>
        <Chip env={env} value={m.map.length} label={env.t('recap.mapFished', { count: m.map.length })} style={pop(env, 1.7)} />
        <Chip env={env} value={changed} label={env.t('recap.mapChanged', { count: changed })} style={pop(env, 1.8)} />
        {share > 0 && <Chip env={env} value={`${share}%`} label={env.t('recap.mapShare')} style={pop(env, 1.9)} />}
      </div>
    </Frame>
  )
}

// ——— 3. What was biting: a podium with the week's photos of each fish. ———
const PHOTO = 230

function Species({ env }: { env: SlideEnv }) {
  const d = env.data
  const sp = d.topSpecies
  const max = Math.max(1, ...sp.map((s) => s.count))
  // Dense place: a tie shares the place (two «1»).
  const placeOf = (c: number) => 1 + new Set(sp.filter((s) => s.count > c).map((s) => s.count)).size
  // Podium order: second on the left, first in the middle, third on the right.
  const cols = sp.length >= 3 ? [sp[1], sp[0], sp[2]] : sp.length === 2 ? [sp[1], sp[0]] : [sp[0]]
  const rest = d.more?.speciesRest ?? []
  return (
    <Frame id="species" env={env}>
      <Title env={env}>{env.t('recap.speciesTitle')}</Title>
      <Sub env={env}>{env.t('recap.speciesSub')}</Sub>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 24, marginTop: 'auto' }}>
        {cols.map((s) => {
          const order = sp.indexOf(s)
          const src = s.photoUrl ? env.img(s.photoUrl, PHOTO * 2, PHOTO * 2) : null
          const grow = at(env, 0.3 + order * 0.12, 0.5)
          const h = Math.round(140 + (s.count / max) * 300)
          return (
            <div key={s.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
              <div style={{ display: 'flex', ...pop(env, 0.75 + order * 0.12) }}>
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- shared markup for the image renderer
                  <img src={src} width={PHOTO} height={PHOTO} style={{ width: PHOTO, height: PHOTO, borderRadius: 40, objectFit: 'cover', border: '6px solid rgba(255,255,255,.9)' }} alt="" />
                ) : (
                  <div style={{ display: 'flex', width: PHOTO, height: PHOTO, borderRadius: 40, background: 'rgba(255,255,255,.2)' }} />
                )}
              </div>
              <div style={{ display: 'flex', minHeight: 110, alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: 40, fontWeight: 800, lineHeight: 1.1, marginTop: 14, ...show(env, 0.85 + order * 0.12) }}>{s.name}</div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', height: Math.max(12, Math.round(h * grow)), marginTop: 12, paddingTop: 22, borderRadius: '30px 30px 0 0', background: placeOf(s.count) === 1 ? YELLOW : 'rgba(255,255,255,.85)', overflow: 'hidden' }}>
                <span style={{ fontFamily: env.fonts.display, fontSize: 100, lineHeight: 1, color: '#7A1200', opacity: grow }}>{placeOf(s.count)}</span>
                <span style={{ fontSize: 34, fontWeight: 800, marginTop: 8, color: '#7A1200', opacity: grow }}>{env.t('recap.speciesCount', { count: s.count })}</span>
              </div>
            </div>
          )
        })}
      </div>
      {rest.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 40 }}>
          <div style={{ display: 'flex', fontSize: 36, fontWeight: 800, color: 'rgba(255,255,255,.9)', ...show(env, 1.4) }}>{env.t('recap.speciesMore', { count: rest.length })}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 18 }}>
            {rest.slice(0, 12).map((s, i) => (
              <div key={s.name} style={{ display: 'flex', padding: '12px 22px', borderRadius: 26, background: 'rgba(255,255,255,.18)', fontSize: 32, fontWeight: 800, ...pop(env, 1.5 + i * 0.04) }}>
                {s.count > 1 ? `${s.name} · ${s.count}` : s.name}
              </div>
            ))}
          </div>
        </div>
      )}
    </Frame>
  )
}

// ——— 4. Trophy: the photo full screen, the size counting up. ———
function Trophy({ env }: { env: SlideEnv }) {
  const d = env.data
  const tr = d.trophy!
  const src = env.img(tr.photoUrl, SLIDE_W, SLIDE_H)
  const m = d.more
  const kg = (v: number) => `${new Intl.NumberFormat(env.lang, { maximumFractionDigits: 1 }).format(v)} ${env.lang === 'en' ? 'kg' : env.lang === 'ka' ? 'კგ' : 'кг'}`
  const p = at(env, 0.45, 0.8)
  const size = tr.lengthCm ? `${Math.round(tr.lengthCm * p)} ${cm(env)}` : tr.weightKg ? kg(tr.weightKg) : null
  const avg = tr.lengthCm && m?.avgLen && m.sized > 1 ? m.avgLen : null
  return (
    <Frame
      id="trophy"
      env={env}
      photo={
        <div style={{ position: 'absolute', top: 0, left: 0, width: SLIDE_W, height: SLIDE_H, display: 'flex' }}>
          {src && (
            // eslint-disable-next-line @next/next/no-img-element -- shared markup for the image renderer
            <img src={src} width={SLIDE_W} height={SLIDE_H} style={{ position: 'absolute', top: 0, left: 0, width: SLIDE_W, height: SLIDE_H, objectFit: 'cover' }} alt="" />
          )}
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 640, display: 'flex', background: 'linear-gradient(rgba(2,30,25,.92), rgba(2,30,25,.5) 55%, rgba(2,30,25,0))' }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 1150, display: 'flex', background: 'linear-gradient(rgba(2,30,25,0), rgba(2,30,25,.65) 40%, rgba(2,30,25,.96))' }} />
        </div>
      }
    >
      <Title env={env}>{env.t('recap.trophyTitle')}</Title>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
        <div style={{ display: 'flex', fontFamily: env.fonts.display, fontSize: 140, lineHeight: 0.95, textTransform: 'uppercase', ...show(env, 0.25) }}>{tr.species}</div>
        {size && <div style={{ display: 'flex', fontFamily: env.fonts.display, fontSize: 170, lineHeight: 1, color: YELLOW, marginTop: 10, ...show(env, 0.4) }}>{size}</div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginTop: 34, ...show(env, 0.9) }}>
          <Avatar env={env} url={tr.avatarUrl} name={tr.name} size={104} ring={YELLOW} />
          <span style={{ fontSize: 46, fontWeight: 800 }}>{env.t('recap.trophyBy', { name: tr.name ?? '—', sector: tr.territoryId })}</span>
        </div>
        {avg && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 44, ...show(env, 1.2) }}>
            {[
              { label: env.t('recap.trophyThis'), v: tr.lengthCm!, c: YELLOW },
              { label: env.t('recap.trophyAvg'), v: avg, c: 'rgba(255,255,255,.6)' },
            ].map((r, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 22, fontSize: 34, fontWeight: 800 }}>
                <span style={{ display: 'flex', width: 230 }}>{r.label}</span>
                <div style={{ display: 'flex', flex: 1, height: 26, borderRadius: 13, background: 'rgba(255,255,255,.14)' }}>
                  <div style={{ display: 'flex', height: 26, borderRadius: 13, width: `${Math.round((r.v / tr.lengthCm!) * 100 * at(env, 1.3 + i * 0.1, 0.6))}%`, background: r.c }} />
                </div>
                <span style={{ display: 'flex', width: 120, justifyContent: 'flex-end' }}>{`${r.v} ${cm(env)}`}</span>
              </div>
            ))}
          </div>
        )}
        {m && m.sized > 0 && m.sized < d.catches && (
          <div style={{ display: 'flex', fontSize: 36, fontWeight: 700, marginTop: 30, lineHeight: 1.3, color: 'rgba(255,255,255,.85)', ...show(env, 1.6) }}>
            {env.t('recap.trophySized', { count: m.sized, total: d.catches })}
          </div>
        )}
      </div>
    </Frame>
  )
}

// ——— 5. Angler of the week: a smooth race through the week (or just the winner without the race data). ———
function Angler({ env }: { env: SlideEnv }) {
  const d = env.data
  const race = d.more?.race ?? []
  if (race.length < 2) return <AnglerSimple env={env} />
  const days = weekdayNames(env.lang, 'short')
  const totals = race.map((r) => r.days.reduce((a, b) => a + b, 0))
  const max = Math.max(1, ...totals)
  // One smooth run through the week: 0 → 7 days, the bars and numbers follow it continuously.
  // Even pace (ease in and out, not a sprint then a crawl), so each day is readable as the runner passes it.
  const lin = Math.min(1, Math.max(0, (env.anim * SEC - 0.35) / 1.5))
  const p = lin * lin * (3 - 2 * lin)
  const pos = p * 7
  const cum = (days7: number[]) => {
    const whole = Math.floor(pos)
    let v = 0
    for (let i = 0; i < Math.min(7, whole); i++) v += days7[i]
    if (whole < 7) v += days7[whole] * (pos - whole)
    return v
  }
  const done = at(env, 1.9, 0.35)
  const gap = totals[0] - totals[1]
  return (
    <Frame id="angler" env={env}>
      <Title env={env}>{env.t('recap.anglerTitle')}</Title>
      <Sub env={env}>{env.t('recap.raceSub')}</Sub>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 70, ...show(env, 0.2) }}>
        <div style={{ display: 'flex', position: 'relative', height: 70 }}>
          <div style={{ display: 'flex', position: 'absolute', left: 0, top: 30, width: CONTENT_W, height: 8, borderRadius: 4, background: 'rgba(0,0,0,.2)' }} />
          <div style={{ display: 'flex', position: 'absolute', left: 0, top: 30, width: Math.round(CONTENT_W * p), height: 8, borderRadius: 4, background: '#fff' }} />
          <div style={{ display: 'flex', position: 'absolute', left: Math.round(CONTENT_W * p) - 17, top: 17, width: 34, height: 34, borderRadius: 17, background: '#fff' }} />
        </div>
        <div style={{ display: 'flex' }}>
          {days.map((n, i) => (
            <span key={i} style={{ display: 'flex', flex: 1, justifyContent: 'center', fontSize: 30, fontWeight: 800, color: pos > i ? '#fff' : 'rgba(255,255,255,.55)' }}>{n}</span>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 72, marginTop: 90, ...show(env, 0.2) }}>
        {race.map((r, i) => {
          const v = cum(r.days)
          const lead = i === 0
          return (
            <div key={r.userId} style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
              <Avatar env={env} url={r.avatarUrl} name={r.name} size={120} ring={lead && done > 0.5 ? YELLOW : undefined} />
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontSize: 44, fontWeight: 800 }}>{r.name ?? '—'}</span>
                  {lead && <span style={{ fontSize: 32, fontWeight: 800, color: YELLOW, opacity: done }}>{env.t('recap.raceWinner')}</span>}
                </div>
                <div style={{ display: 'flex', height: 34, marginTop: 14, borderRadius: 17, background: 'rgba(0,0,0,.2)' }}>
                  <div style={{ display: 'flex', height: 34, borderRadius: 17, width: `${Math.max(4, Math.round((v / max) * 100))}%`, background: lead ? YELLOW : 'rgba(255,255,255,.9)' }} />
                </div>
              </div>
              <span style={{ display: 'flex', width: 120, justifyContent: 'flex-end', fontFamily: env.fonts.display, fontSize: 80, lineHeight: 1 }}>{Math.round(v)}</span>
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', marginTop: 'auto', padding: 40, borderRadius: 40, background: 'rgba(0,0,0,.2)', fontSize: 40, fontWeight: 800, lineHeight: 1.3, ...show(env, 1.95) }}>
        {gap > 0
          ? env.t('recap.raceGap', { name: race[0].name ?? '—', total: totals[0], count: gap })
          : env.t('recap.raceTie', { total: totals[0] })}
      </div>
    </Frame>
  )
}

function AnglerSimple({ env }: { env: SlideEnv }) {
  const a = env.data.angler!
  return (
    <Frame id="angler" env={env}>
      <Title env={env}>{env.t('recap.anglerTitle')}</Title>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 'auto', marginBottom: 'auto' }}>
        <div style={{ display: 'flex', ...pop(env, 0.2) }}>
          <Avatar env={env} url={a.avatarUrl} name={a.name} size={440} ring={YELLOW} />
        </div>
        <div style={{ display: 'flex', fontSize: 92, fontWeight: 800, marginTop: 44, ...show(env, 0.5) }}>{a.name ?? '—'}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 20, ...show(env, 0.7) }}>
          <span style={{ fontFamily: env.fonts.display, fontSize: 230, lineHeight: 0.9, color: YELLOW }}>{Math.round(a.catches * at(env, 0.7, 0.9))}</span>
          <span style={{ fontSize: 52, fontWeight: 800 }}>{env.t('recap.anglerCatches', { count: a.catches })}</span>
        </div>
        {a.captures > 0 && <div style={{ display: 'flex', fontSize: 46, marginTop: 14, color: 'rgba(255,255,255,.85)', ...show(env, 1.1) }}>{env.t('recap.anglerCaptures', { count: a.captures })}</div>}
      </div>
    </Frame>
  )
}

// A close map around one sector that zooms in on it as the slide comes in.
// The picture is drawn at twice the pixels, so the zoom stays sharp.
const ZOOM_TO = 1.3
const SECTOR_MAP_H = 560
const BATTLE_MAP_H = 620

function sectorMap(env: SlideEnv, lat: number, lng: number, w: number, h: number) {
  // The sector and its neighbourhood: about 2.5 km across before the zoom.
  return recapMap(env.city, [{ lat, lng }], w, h, { minZoom: 13.2, maxZoom: 13.2, scale: 2 })
}

function ZoomMap({ env, lat, lng, id, w, h, from, extra }: { env: SlideEnv; lat: number; lng: number; id: string; w: number; h: number; from: number; extra?: { lat: number; lng: number; n: number }[] }) {
  const map = sectorMap(env, lat, lng, w, h)
  const [sx, sy] = map.at(lat, lng)
  const k = 1 + (ZOOM_TO - 1) * at(env, from, 1.1)
  const tx = w / 2 - sx * k
  const ty = h / 2 - sy * k
  return (
    <MapBox env={env} src={null} w={w} h={h} style={{ opacity: at(env, from - 0.1, 0.3) }}>
      <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, width: w, height: h, transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${k.toFixed(3)})`, transformOrigin: '0 0' }}>
        {(() => {
          const src = env.img(map.url, w, h)
          return src ? (
            // eslint-disable-next-line @next/next/no-img-element -- shared markup for the image renderer
            <img src={src} width={w} height={h} style={{ position: 'absolute', top: 0, left: 0, width: w, height: h }} alt="" />
          ) : null
        })()}
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', top: 0, left: 0 }}>
          {(extra ?? []).map((s, i) => (
            <polygon key={i} points={map.hex(s.lat, s.lng)} fill="#FF8A2A" fillOpacity={0.4} stroke={HEX_EDGE} strokeOpacity={0.35} strokeWidth={2} strokeLinejoin="round" />
          ))}
          <polygon points={map.hex(lat, lng)} fill="#F0400F" fillOpacity={0.95} stroke={HEX_EDGE} strokeWidth={5} strokeLinejoin="round" />
        </svg>
      </div>
      <div style={{ display: 'flex', position: 'absolute', left: w / 2 + 70 * ZOOM_TO, top: h / 2 - 28, ...pop(env, from + 1.0) }}>
        <span style={{ display: 'flex', padding: '8px 18px', borderRadius: 20, background: '#1B1530', color: '#fff', fontSize: 30, fontWeight: 800 }}>{id}</span>
      </div>
    </MapBox>
  )
}

// ——— 6. Sector of the week: where it is, how much of the city's fish came from it, who holds it. ———
function Sector({ env }: { env: SlideEnv }) {
  const d = env.data
  const s = d.sector!
  const x = d.more!.sector!
  const share = d.catches ? s.catches / d.catches : 0
  const near = d.more!.map.filter((m) => m.id !== s.territoryId)
  return (
    <Frame id="sector" env={env}>
      <Title env={env}>{env.t('recap.sectorTitle')}</Title>
      <div style={{ display: 'flex', marginTop: 36 }}>
        <ZoomMap env={env} lat={x.lat} lng={x.lng} id={s.territoryId} w={CONTENT_W} h={SECTOR_MAP_H} from={0.15} extra={near} />
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 40, ...show(env, 1.15) }}>
        <span style={{ fontFamily: env.fonts.display, fontSize: 140, lineHeight: 1, color: YELLOW }}>{Math.round(s.catches * at(env, 1.15, 0.7))}</span>
        <span style={{ fontSize: 40, fontWeight: 800 }}>{env.t('recap.sectorOf', { total: d.catches })}</span>
      </div>
      <div style={{ display: 'flex', height: 26, marginTop: 18, borderRadius: 13, background: 'rgba(255,255,255,.18)', ...show(env, 1.15) }}>
        <div style={{ display: 'flex', height: 26, borderRadius: 13, width: `${Math.round(share * 100 * at(env, 1.25, 0.6))}%`, background: YELLOW }} />
      </div>
      <div style={{ display: 'flex', gap: 20, marginTop: 34 }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: 30, borderRadius: 36, background: 'rgba(0,0,0,.2)', ...show(env, 1.45) }}>
          <span style={{ fontFamily: env.fonts.display, fontSize: 70, lineHeight: 1 }}>{x.anglers}</span>
          <span style={{ fontSize: 32, fontWeight: 800, marginTop: 8 }}>{env.t('recap.sectorAnglers', { count: x.anglers })}</span>
          {x.topAngler && <span style={{ fontSize: 28, fontWeight: 700, marginTop: 8, color: 'rgba(255,255,255,.8)' }}>{env.t('recap.sectorTop', { name: x.topAngler.name ?? '—', count: x.topAngler.n })}</span>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: 30, borderRadius: 36, background: 'rgba(0,0,0,.2)', ...show(env, 1.55) }}>
          <span style={{ fontFamily: env.fonts.display, fontSize: 70, lineHeight: 1 }}>{x.species}</span>
          <span style={{ fontSize: 32, fontWeight: 800, marginTop: 8 }}>{env.t('recap.sectorSpecies', { count: x.species })}</span>
          {x.topSpecies && <span style={{ fontSize: 28, fontWeight: 700, marginTop: 8, color: 'rgba(255,255,255,.8)' }}>{env.t('recap.sectorTop', { name: x.topSpecies.name, count: x.topSpecies.n })}</span>}
        </div>
      </div>
      {x.owner && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginTop: 'auto', padding: 26, borderRadius: 36, background: 'rgba(255,255,255,.16)', ...show(env, 1.8) }}>
          <Avatar env={env} url={x.owner.avatarUrl} name={x.owner.name} size={96} ring={YELLOW} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 40, fontWeight: 800 }}>{env.t('recap.sectorHolder', { name: x.owner.name ?? '—' })}</span>
            {x.owner.clan && <span style={{ fontSize: 30, fontWeight: 700, color: 'rgba(255,255,255,.85)', marginTop: 4 }}>{env.t('recap.clanOf', { clan: x.owner.clan })}</span>}
          </div>
        </div>
      )}
    </Frame>
  )
}

// «39 мин», «5 ч», «2 дн»: how long a fight over a sector took.
function spanText(env: SlideEnv, ms: number) {
  const min = Math.max(1, Math.round(ms / 60000))
  if (min < 60) return env.t('recap.spanMin', { count: min })
  const h = Math.round(min / 60)
  if (h < 48) return env.t('recap.spanHour', { count: h })
  return env.t('recap.spanDay', { count: Math.round(h / 24) })
}

// ——— 7. Battle for a sector: where, and every capture in order. ———
function Battle({ env }: { env: SlideEnv }) {
  const b = env.data.more!.battle!
  const ev = b.events.slice(-5)
  const days = weekdayNames(env.lang, 'short')
  const span = new Date(b.events[b.events.length - 1].at).getTime() - new Date(b.events[0].at).getTime()
  const last = b.events[b.events.length - 1]
  const when = (local: string) => {
    const dt = new Date(`${local}:00Z`)
    return `${days[(dt.getUTCDay() + 6) % 7]} ${local.slice(11, 16)}`
  }
  return (
    <Frame id="battle" env={env}>
      <Title env={env}>{env.t('recap.battleTitle')}</Title>
      <Sub env={env}>{env.t('recap.battleSub', { count: b.events.length, span: spanText(env, span) })}</Sub>
      <div style={{ display: 'flex', marginTop: 36 }}>
        <ZoomMap env={env} lat={b.lat} lng={b.lng} id={b.territoryId} w={CONTENT_W} h={BATTLE_MAP_H} from={0.2} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 26, marginTop: 44 }}>
        {ev.map((e, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 24, ...show(env, 0.6 + i * 0.2) }}>
            <span style={{ display: 'flex', width: 150, fontSize: 32, fontWeight: 800, color: 'rgba(255,255,255,.75)' }}>{when(e.local)}</span>
            <Avatar env={env} url={e.avatarUrl} name={e.name} size={92} ring={i === ev.length - 1 ? YELLOW : undefined} />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <span style={{ fontSize: 38, fontWeight: 800 }}>{e.clan ? `${e.name ?? '—'} · ${e.clan}` : (e.name ?? '—')}</span>
              <span style={{ fontSize: 30, fontWeight: 700, marginTop: 4, color: 'rgba(255,255,255,.8)' }}>
                {[e.prevName ? env.t('recap.battleFrom', { name: e.prevName }) : null, e.species ? (e.lengthCm ? `${e.species} ${e.lengthCm} ${cm(env)}` : e.species) : null].filter(Boolean).join(' · ')}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', marginTop: 'auto', padding: 34, borderRadius: 36, background: 'rgba(255,255,255,.14)', fontSize: 40, fontWeight: 800, ...show(env, 0.7 + ev.length * 0.2) }}>
        {env.t('recap.battleNow', { name: last.name ?? '—' })}
      </div>
    </Frame>
  )
}

// ——— 8. When it was biting: a real clock face, 12 on top. ———
// Two rings so morning and evening don't merge: the outer one is noon → midnight, the inner one midnight → noon.
// The day as 24 columns, one an hour, from 6:00 round to 5:00 — so an evening-into-night window (22–01) stays in
// one piece. The columns grow left to right like the day passing, then the best three hours light up.
const DAY_FROM = 6
const CHART_H = 560

function Time({ env }: { env: SlideEnv }) {
  const d = env.data
  const win = busiestWindow(d.hours)
  const peak = Math.max(1, ...d.hours)
  const inWin = (h: number) => !!win && (h - win.from + 24) % 24 < 3
  const total = d.hours.reduce((a, b) => a + b, 0)
  const winSum = win ? [0, 1, 2].reduce((a, k) => a + d.hours[(win.from + k) % 24], 0) : 0
  const pct = total ? Math.round((winSum / total) * 100) : 0
  const bestDay = d.weekdays.indexOf(Math.max(...d.weekdays))
  const dayName = weekdayNames(env.lang, 'long')[bestDay]
  const hours = Array.from({ length: 24 }, (_, i) => (DAY_FROM + i) % 24)
  const GAP = 8
  const bw = (CONTENT_W - GAP * 23) / 24
  const xOf = (i: number) => i * (bw + GAP)
  const w0 = win ? (win.from - DAY_FROM + 24) % 24 : -1
  const band = win && w0 <= 21 ? { left: xOf(w0) - 10, width: bw * 3 + GAP * 2 + 20 } : null
  const lit = at(env, 1.45, 0.4)
  const parts: TKey[] = ['recap.partMorning', 'recap.partDay', 'recap.partEvening', 'recap.partNight']
  return (
    <Frame id="time" env={env}>
      <Title env={env}>{env.t('recap.timeTitle')}</Title>
      {win && (
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 24, ...show(env, 0.1) }}>
          <span style={{ fontSize: 42, fontWeight: 800, color: 'rgba(255,255,255,.88)' }}>{env.t('recap.timeSub')}</span>
          <div style={{ display: 'flex', fontFamily: env.fonts.display, fontSize: 150, lineHeight: 1, color: YELLOW, marginTop: 8 }}>
            <span>{hh(win.from)}</span>
            <span style={{ margin: '0 12px' }}>–</span>
            <span>{hh(win.to)}</span>
          </div>
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto', marginBottom: 'auto' }}>
        <div style={{ display: 'flex', position: 'relative', width: CONTENT_W, height: CHART_H + 90 }}>
          {band && (
            <div style={{ display: 'flex', position: 'absolute', left: band.left, top: 0, width: band.width, height: CHART_H + 90, borderRadius: 28, background: 'rgba(255,225,77,.16)', opacity: lit }} />
          )}
          {band && (
            <div style={{ display: 'flex', position: 'absolute', left: Math.min(CONTENT_W - 170, Math.max(0, band.left + band.width / 2 - 85)), top: 14, width: 170, height: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 32, background: YELLOW, color: '#1B1530', fontFamily: env.fonts.display, fontSize: 46, ...pop(env, 1.6) }}>
              {pct}%
            </div>
          )}
          {hours.map((h, i) => {
            const n = d.hours[h]
            const k = at(env, 0.3 + i * 0.04, 0.35)
            const hot = inWin(h)
            const bh = n > 0 ? Math.max(14, Math.round((n / peak) * (CHART_H - 110) * k)) : 8
            return (
              <div
                key={h}
                style={{
                  display: 'flex',
                  position: 'absolute',
                  left: xOf(i),
                  top: CHART_H - bh,
                  width: bw,
                  height: bh,
                  borderRadius: bw / 2,
                  background: hot && lit > 0.5 ? YELLOW : n > 0 ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.25)',
                  opacity: Math.max(0.15, k),
                }}
              />
            )
          })}
          {hours.map((h, i) =>
            i % 3 === 0 ? (
              <span key={`l${h}`} style={{ display: 'flex', position: 'absolute', left: xOf(i) + bw / 2 - 30, top: CHART_H + 14, width: 60, justifyContent: 'center', fontSize: 30, fontWeight: 800, color: 'rgba(255,255,255,.8)', opacity: at(env, 0.3 + i * 0.04, 0.35) }}>
                {h}
              </span>
            ) : null,
          )}
        </div>
        <div style={{ display: 'flex', marginTop: 10, ...show(env, 1.2) }}>
          {parts.map((key) => (
            <div key={key} style={{ display: 'flex', flex: 1, flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ display: 'flex', width: '92%', height: 6, borderRadius: 3, background: 'rgba(255,255,255,.3)' }} />
              <span style={{ display: 'flex', fontSize: 32, fontWeight: 800, marginTop: 10, color: 'rgba(255,255,255,.9)' }}>{env.t(key)}</span>
            </div>
          ))}
        </div>
      </div>
      {win && total > 0 && (
        <div style={{ display: 'flex', fontSize: 42, fontWeight: 800, ...show(env, 1.75) }}>{env.t('recap.timeShare', { pct })}</div>
      )}
      <div style={{ display: 'flex', fontSize: 42, fontWeight: 800, marginTop: 16, ...show(env, 1.85) }}>{env.t('recap.timeDay', { day: dayName })}</div>
    </Frame>
  )
}

// ——— 9. Clans of the week: who holds the water now, and who gained. ———
function Clans({ env }: { env: SlideEnv }) {
  const cl = env.data.more!.clans
  const [a, b] = cl
  const share = a.sectors / Math.max(1, a.sectors + b.sectors)
  const k = at(env, 0.35, 1.0)
  const split = 0.5 + (share - 0.5) * k
  const rows = cl.slice(0, 5)
  const best = [...cl].sort((x, y) => y.won - y.lost - (x.won - x.lost))[0]
  const bestGain = best ? best.won - best.lost : 0
  const colors = [YELLOW, '#FFFFFF', '#9DFFC9', '#FFC9A0', '#C9E0FF']
  return (
    <Frame id="clans" env={env}>
      <Title env={env}>{env.t('recap.clansTitle')}</Title>
      <Sub env={env}>{env.t('recap.clansSub')}</Sub>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 60, fontSize: 40, fontWeight: 800, ...show(env, 0.15) }}>
        <span>{a.name}</span>
        <span>{b.name}</span>
      </div>
      <div style={{ display: 'flex', height: 110, marginTop: 16, borderRadius: 55, overflow: 'hidden', background: '#fff', ...show(env, 0.15) }}>
        <div style={{ display: 'flex', alignItems: 'center', width: `${(split * 100).toFixed(1)}%`, height: 110, paddingLeft: 40, background: YELLOW }}>
          <span style={{ fontFamily: env.fonts.display, fontSize: 64, color: '#063B22' }}>{a.sectors}</span>
        </div>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingRight: 40 }}>
          <span style={{ fontFamily: env.fonts.display, fontSize: 64, color: '#063B22' }}>{b.sectors}</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 60, ...show(env, 0.15) }}>
        {rows.map((c, i) => {
          const delta = c.won - c.lost
          return (
            <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 26, padding: '24px 30px', borderRadius: 36, background: 'rgba(0,0,0,.2)' }}>
              <span style={{ display: 'flex', width: 40, fontFamily: env.fonts.display, fontSize: 48 }}>{i + 1}</span>
              <div style={{ display: 'flex', width: 18, height: 64, borderRadius: 9, background: colors[i] }} />
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <span style={{ fontSize: 40, fontWeight: 800 }}>{c.name}</span>
                <span style={{ fontSize: 30, fontWeight: 700, color: 'rgba(255,255,255,.8)', marginTop: 4 }}>
                  {env.t('recap.clanSectors', { count: c.sectors })} · {env.t('recap.clanPlayers', { count: c.players })}
                </span>
              </div>
              {delta !== 0 && (
                <span style={{ display: 'flex', padding: '10px 20px', borderRadius: 22, fontSize: 32, fontWeight: 800, background: delta > 0 ? YELLOW : 'rgba(0,0,0,.3)', color: delta > 0 ? '#063B22' : '#fff', ...pop(env, 1.4 + i * 0.06) }}>
                  {env.t('recap.clanDelta', { sign: delta > 0 ? '+' : '−', count: Math.abs(delta) })}
                </span>
              )}
            </div>
          )
        })}
      </div>
      {bestGain > 0 && (
        <div style={{ display: 'flex', marginTop: 'auto', fontSize: 42, fontWeight: 800, lineHeight: 1.3, ...show(env, 1.75) }}>
          {env.t('recap.clansBest', { clan: best.name, count: bestGain })}
        </div>
      )}
    </Frame>
  )
}

// ——— 10. You this week: your share of the city's fish, then your place among the others. ———
function You({ env }: { env: SlideEnv }) {
  const d = env.data
  const me = d.me
  const active = !!me && me.catches > 0
  if (!active) {
    return (
      <Frame id="you" env={env}>
        <Title env={env}>{env.t('recap.youTitle')}</Title>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto', marginBottom: 'auto' }}>
          <div style={{ display: 'flex', fontFamily: env.fonts.display, fontSize: 300, lineHeight: 0.9, color: YELLOW, ...show(env, 0.2) }}>0</div>
          <div style={{ display: 'flex', fontSize: 78, fontWeight: 800, marginTop: 30, lineHeight: 1.1, ...show(env, 0.4) }}>{env.t('recap.youEmpty')}</div>
          <div style={{ display: 'flex', fontSize: 48, marginTop: 24, color: 'rgba(255,255,255,.88)', lineHeight: 1.3, ...show(env, 0.6) }}>{env.t('recap.youEmptySub')}</div>
        </div>
      </Frame>
    )
  }
  const share = d.catches ? me!.catches / d.catches : 0
  const every = share > 0 ? Math.round(1 / share) : 0
  const R = 170
  const C = 2 * Math.PI * R
  const k = at(env, 0.3, 1.0)
  const board = d.more?.board ?? []
  const mine = board.find((r) => r.me)
  const above = mine ? board.find((r) => r.place === mine.place - 1) : undefined
  const need = mine && above ? above.sectors - mine.sectors + 1 : 0
  return (
    <Frame id="you" env={env}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28, ...show(env, 0) }}>
        <Avatar env={env} url={me!.avatarUrl} name={me!.name} size={120} ring={YELLOW} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05 }}>{env.t('recap.youTitle')}</span>
          <span style={{ fontSize: 36, fontWeight: 700, color: 'rgba(255,255,255,.85)' }}>{me!.name ?? ''}</span>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 44, marginTop: 50, ...show(env, 0.2) }}>
        <div style={{ display: 'flex', position: 'relative', width: R * 2 + 60, height: R * 2 + 60 }}>
          <svg width={R * 2 + 60} height={R * 2 + 60} viewBox={`0 0 ${R * 2 + 60} ${R * 2 + 60}`} style={{ position: 'absolute', top: 0, left: 0 }}>
            <circle cx={R + 30} cy={R + 30} r={R} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth={46} />
            <circle cx={R + 30} cy={R + 30} r={R} fill="none" stroke={YELLOW} strokeWidth={46} strokeLinecap="round" strokeDasharray={`${(C * share * k).toFixed(1)} ${C.toFixed(1)}`} transform={`rotate(-90 ${R + 30} ${R + 30})`} />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'absolute', top: 0, left: 0, width: R * 2 + 60, height: R * 2 + 60 }}>
            <span style={{ fontFamily: env.fonts.display, fontSize: 150, lineHeight: 1 }}>{Math.round(me!.catches * k)}</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 18 }}>
          <span style={{ fontSize: 40, fontWeight: 800, color: 'rgba(255,255,255,.88)', ...show(env, 0.3) }}>{env.t('recap.youOf', { total: d.catches })}</span>
          {every >= 2 && <span style={{ fontSize: 50, fontWeight: 800, lineHeight: 1.2, ...show(env, 1.1) }}>{env.t('recap.youEvery', { n: every })}</span>}
        </div>
      </div>
      {board.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 44, padding: '28px 34px', borderRadius: 40, background: 'rgba(0,0,0,.2)', ...show(env, 1.3) }}>
          <span style={{ fontSize: 32, fontWeight: 800, color: 'rgba(255,255,255,.85)' }}>{env.t('recap.youBoard')}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}>
            {board.map((r) => (
              <div key={r.place} style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '16px 22px', borderRadius: 26, background: r.me ? YELLOW : 'transparent', color: r.me ? '#7A0035' : '#fff', fontSize: 38, fontWeight: 800 }}>
                <span style={{ display: 'flex', width: 50, fontFamily: env.fonts.display, fontSize: 46 }}>{r.place}</span>
                <span style={{ display: 'flex', flex: 1 }}>{r.me ? env.t('recap.youMe') : (r.name ?? '—')}</span>
                <span style={{ display: 'flex' }}>{env.t('recap.youRow', { sectors: r.sectors, catches: r.catches })}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 20, marginTop: 30 }}>
        <Chip env={env} value={me!.captures} label={env.t('recap.chipSectors', { count: me!.captures })} style={pop(env, 1.6)} />
        <Chip env={env} value={me!.species} label={env.t('recap.chipSpecies', { count: me!.species })} style={pop(env, 1.7)} />
      </div>
      {need > 0 && above && (
        <div style={{ display: 'flex', justifyContent: 'center', textAlign: 'center', marginTop: 'auto', paddingTop: 30, fontSize: 42, fontWeight: 800, lineHeight: 1.3, ...show(env, 1.9) }}>{env.t('recap.youNext', { place: above.place, count: need })}</div>
      )}
    </Frame>
  )
}

// The last slide sums the whole week up as one card of tiles — the slide
// people share most, so everything worth bragging about is on it.
const TILE_GAP = 24
const TILE_W = (912 - TILE_GAP) / 2

function Tile({ children, photo, bg, height, width = TILE_W, appear }: { children: ReactNode; photo?: string | null; bg?: string; height: number; width?: number; appear: { opacity: number; transform: string } }) {
  return (
    <div
      style={{
        display: 'flex',
        position: 'relative',
        width,
        height,
        borderRadius: 36,
        overflow: 'hidden',
        background: bg ?? 'rgba(255,255,255,.16)',
        ...appear,
      }}
    >
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- shared markup for the image renderer
        <img src={photo} width={width} height={height} style={{ position: 'absolute', top: 0, left: 0, width, height, objectFit: 'cover' }} alt="" />
      )}
      {photo && <div style={{ position: 'absolute', top: 0, left: 0, width, height, display: 'flex', background: 'linear-gradient(rgba(20,6,30,.05), rgba(20,6,30,.8))' }} />}
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', position: 'relative', width, height, padding: 28 }}>{children}</div>
    </div>
  )
}

function Final({ env }: { env: SlideEnv }) {
  const d = env.data
  const top = d.topSpecies[0]
  const win = busiestWindow(d.hours)
  const me = d.me
  const shown = (i: number) => reveal(env.anim, i, 0.09, 0.42)
  const label = (text: string) => <span style={{ fontSize: 30, fontWeight: 800, color: 'rgba(255,255,255,.85)' }}>{text}</span>
  const sizeOf = (cm: number | null, kg: number | null) =>
    cm ? `${cm} ${env.lang === 'en' ? 'cm' : env.lang === 'ka' ? 'სმ' : 'см'}` : kg ? `${new Intl.NumberFormat(env.lang, { maximumFractionDigits: 1 }).format(kg)} ${env.lang === 'en' ? 'kg' : env.lang === 'ka' ? 'კგ' : 'кг'}` : ''

  return (
    <Frame id="final" env={env}>
      <div style={{ display: 'flex', fontSize: 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1 }}>{env.t('recap.finalTitle', { cityIn: env.t(`recap.cityIn.${env.city}` as TKey) })}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: TILE_GAP, marginTop: 44 }}>
        <Tile height={290} bg="rgba(255,225,77,.95)" appear={shown(0)}>
          <span style={{ fontFamily: env.fonts.display, fontSize: 150, lineHeight: 0.9, color: '#C2185B' }}>{count(d.catches, env.anim)}</span>
          <span style={{ fontSize: 40, fontWeight: 800, color: '#7A0E3A' }}>{env.t('recap.introBig', { count: d.catches })}</span>
        </Tile>
        <Tile height={290} appear={shown(1)}>
          <span style={{ fontFamily: env.fonts.display, fontSize: 150, lineHeight: 0.9, color: YELLOW }}>{count(d.anglers, env.anim)}</span>
          <span style={{ fontSize: 40, fontWeight: 800 }}>{env.t('recap.finalAnglers', { count: d.anglers })}</span>
        </Tile>
        {top && (
          <Tile height={300} photo={top.photoUrl ? env.img(top.photoUrl, 888, 600) : null} appear={shown(2)}>
            {label(env.t('recap.finalTop'))}
            <span style={{ fontSize: 54, fontWeight: 800, lineHeight: 1.05 }}>{top.name}</span>
          </Tile>
        )}
        {d.trophy && (
          <Tile height={300} photo={env.img(d.trophy.photoUrl, 888, 600)} appear={shown(3)}>
            {label(env.t('recap.finalTrophy'))}
            <span style={{ fontFamily: env.fonts.display, fontSize: 84, lineHeight: 1, color: YELLOW }}>{sizeOf(d.trophy.lengthCm, d.trophy.weightKg)}</span>
            <span style={{ fontSize: 34, fontWeight: 800 }}>{d.trophy.species}</span>
          </Tile>
        )}
        {d.sector && (
          <Tile height={230} appear={shown(4)}>
            {label(env.t('recap.sectorTitle'))}
            <div style={{ display: 'flex', alignItems: 'flex-end', height: 72, fontFamily: env.fonts.display, fontSize: 66, lineHeight: 1 }}>{d.sector.territoryId}</div>
          </Tile>
        )}
        {win && (
          <Tile height={230} appear={shown(5)}>
            {label(env.t('recap.timeTitle'))}
            <div style={{ display: 'flex', alignItems: 'flex-end', height: 72, fontFamily: env.fonts.display, fontSize: 66, lineHeight: 1 }}>
              <span>{hh(win.from)}</span>
              <span style={{ margin: '0 6px' }}>–</span>
              <span>{hh(win.to)}</span>
            </div>
          </Tile>
        )}
        <Tile height={170} width={912} bg="rgba(0,0,0,.18)" appear={shown(6)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 26, height: 114 }}>
            {me && <Avatar env={env} url={me.avatarUrl} name={me.name} size={100} ring={YELLOW} />}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {label(env.t('recap.youTitle'))}
              <span style={{ fontSize: 48, fontWeight: 800 }}>
                {me && me.catches > 0
                  ? `${me.catches} ${env.t('recap.youCatches', { count: me.catches })}${me.place ? ` · ${env.t('recap.youPlace', { place: me.place })}` : ''}`
                  : env.t('recap.youEmpty')}
              </span>
            </div>
          </div>
        </Tile>
      </div>
      <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, marginTop: 40, color: 'rgba(255,255,255,.92)', lineHeight: 1.3 }}>{env.t('recap.finalSub')}</div>
    </Frame>
  )
}

export function RecapSlide({ id, env }: { id: SlideId; env: SlideEnv }) {
  switch (id) {
    case 'intro':
      return <Intro env={env} />
    case 'map':
      return <MapSlide env={env} />
    case 'species':
      return <Species env={env} />
    case 'trophy':
      return <Trophy env={env} />
    case 'angler':
      return <Angler env={env} />
    case 'sector':
      return <Sector env={env} />
    case 'battle':
      return <Battle env={env} />
    case 'time':
      return <Time env={env} />
    case 'clans':
      return <Clans env={env} />
    case 'you':
      return <You env={env} />
    case 'final':
      return <Final env={env} />
  }
}

// Every picture a slide draws, so the server can fetch them up front. Same
// urls and boxes as the slide asks env.img for (the maps are built the same way).
export function slideImages(id: SlideId, d: WeekRecap, city: CityId): { url: string; w: number; h: number }[] {
  const m = d.more
  const avatar = (url: string | null | undefined, size: number) => (url ? [{ url, w: size * 2, h: size * 2 }] : [])
  switch (id) {
    case 'map':
      return m && m.map.length ? [{ url: recapMap(city, m.map, MAP_W, MAP_H, { pad: 110, maxZoom: 15 }).url, w: MAP_W, h: MAP_H }] : []
    case 'species':
      return d.topSpecies.filter((s) => s.photoUrl).map((s) => ({ url: s.photoUrl!, w: PHOTO * 2, h: PHOTO * 2 }))
    case 'trophy':
      return d.trophy ? [{ url: d.trophy.photoUrl, w: SLIDE_W, h: SLIDE_H }, ...avatar(d.trophy.avatarUrl, 104)] : []
    case 'angler':
      return m && m.race.length >= 2 ? m.race.flatMap((r) => avatar(r.avatarUrl, 120)) : avatar(d.angler?.avatarUrl, 440)
    case 'sector': {
      const x = m?.sector
      if (!x) return []
      const map = recapMap(city, [{ lat: x.lat, lng: x.lng }], CONTENT_W, SECTOR_MAP_H, { minZoom: 13.2, maxZoom: 13.2, scale: 2 })
      return [{ url: map.url, w: CONTENT_W, h: SECTOR_MAP_H }, ...avatar(x.owner?.avatarUrl, 96)]
    }
    case 'battle': {
      const b = m?.battle
      if (!b) return []
      const map = recapMap(city, [{ lat: b.lat, lng: b.lng }], CONTENT_W, BATTLE_MAP_H, { minZoom: 13.2, maxZoom: 13.2, scale: 2 })
      return [{ url: map.url, w: CONTENT_W, h: BATTLE_MAP_H }, ...b.events.slice(-5).flatMap((e) => avatar(e.avatarUrl, 92))]
    }
    case 'you':
      return avatar(d.me?.avatarUrl, 120)
    case 'final':
      return [
        ...(d.topSpecies[0]?.photoUrl ? [{ url: d.topSpecies[0].photoUrl, w: 888, h: 600 }] : []),
        ...(d.trophy ? [{ url: d.trophy.photoUrl, w: 888, h: 600 }] : []),
        ...avatar(d.me?.avatarUrl, 100),
      ]
    default:
      return []
  }
}

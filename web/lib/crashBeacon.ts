'use client'

// Finds out when the phone kills the app's page. When iOS runs short of memory it
// throws the WebView away without a word — no error, no log — and the player
// just sees the app start over. A note left on the phone tells that apart from a
// normal close: while the app is in front it keeps «where we are» (the screen,
// how big the page is); going to the background, or any normal reload, marks the
// note «left cleanly». If the next launch finds a note that was NOT marked, the
// last launch ended without warning — and that is reported to the super admins
// with the screen it happened on and what the page weighed.
import { lightMapState, markDeviceStrained, realPixelRatio } from '@/lib/mapbox/lightMode'

// The build this page runs (short): the report names the one that died, and the one the next launch runs.
const BUILD = (process.env.APP_VERSION ?? 'dev').slice(0, 7)
const KEY = 'range:beacon'
const REPORTED_KEY = 'range:beaconReported'
// Close together while the app starts (that is when it is most at risk), then easy.
const HEARTBEAT_EARLY_MS = 3_000
const HEARTBEAT_MS = 15_000
const EARLY_FOR_MS = 60_000
// A last beat older than this is a page that was set aside, not one killed in front of the player.
const AWAY_AFTER_MS = 60_000
const REPORT_EVERY_MS = 60 * 60_000

type Beacon = { screen: string; layer?: string; at: number; started: number; clean: boolean; nodes: number; canvases: number; screens: number; images: number; heapMB: number | null; nav: string; trail: string; ver?: string; light?: boolean | null; memory?: Weight }

function read(): Beacon | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Beacon) : null
  } catch {
    return null
  }
}
function write(b: Beacon) {
  try {
    localStorage.setItem(KEY, JSON.stringify(b))
  } catch {
    // storage off: no beacon, nothing else changes
  }
}

// «Loading» until the app's screens are on the page (the launch screen is all there is).
function activeScreen(): string {
  const id = document.querySelector('.screens .screen.active')?.id ?? document.querySelector('.screen.active')?.id
  if (id) return id
  return document.querySelector('.screen') ? 'none' : 'загрузка'
}

// What lies over the screen: a sheet or a viewer is not a screen of its own, and the report of 13.11 (id 695) said
// «screen-catch-photo» when the comments sheet had just been opened over it.
function openLayer(): string | undefined {
  if (document.querySelector('.comments-overlay')) return 'комментарии'
  if (document.querySelector('.photo-viewer, .lightbox-overlay')) return 'фото крупно'
  const modals = document.querySelectorAll('.modal-overlay, .move-sheet-overlay')
  if (modals.length) {
    // 13.12.2026: «окно» alone did not say which one (14 reports of one player, 8 of them «profile, поверх: окно»).
    const top = modals[modals.length - 1]
    const title = (top.querySelector('[aria-label]')?.getAttribute('aria-label') || top.querySelector('h1, h2, h3, h4, .modal-title, strong')?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40)
    return title ? `окно «${title}»` : 'окно'
  }
  return undefined
}

// Every running copy of the app holds a lock named after its start time. A copy that finds an unfinished
// note checks whether that copy is still alive: two tabs share one note, and the second tab took the first,
// alive, for one killed (13.12.2026: two such reports came from a laptop, 1728×907). Without Web Locks
// (old browsers), it reports as before.
const LOCK_PREFIX = 'range:page:'
function holdPageLock(started: number) {
  try {
    navigator.locks?.request(LOCK_PREFIX + started, () => new Promise<void>(() => {})).catch(() => {})
  } catch {}
}
async function stillAlive(started: number): Promise<boolean> {
  try {
    if (!navigator.locks?.query) return false
    const { held } = await navigator.locks.query()
    return !!held?.some((l) => l.name === LOCK_PREFIX + started)
  } catch {
    return false
  }
}

// What the pictures and canvases on the page weigh once drawn — iOS gives no heap figure, and the count of
// <img> alone (it was 140–280 in most reports, 13.11.2026) cannot tell a page of small thumbnails from one holding
// a few 1600 px originals (≈7.7 MB each when decoded). A decoded picture is width × height × 4 bytes, one per
// address however many <img> show it; parked ones (lib/screenImagePark.ts) have let theirs go.
type Weight = { imgMB: number; originals: number; biggest: string; canvasMB: number; parked: number }

function imageKind(src: string): string {
  if (src.startsWith('blob:')) return 'снимок'
  if (src.startsWith('data:')) return 'встроенная'
  if (src.includes('/storage/v1/render/image/') || /\.t\d+\.jpg(\?|$)/.test(src)) return 'миниатюра'
  if (src.includes('/storage/v1/object/public/') || src.startsWith('https://photos.catchrange.com/')) return 'оригинал'
  if (src.startsWith(location.origin)) return 'своя'
  return 'чужая'
}

export function pageWeight(): Weight {
  const seen = new Set<string>()
  let bytes = 0
  let originals = 0
  let best = 0
  let biggest = ''
  for (const img of Array.from(document.images)) {
    const src = img.currentSrc || img.src
    if (!src || img.hasAttribute('data-parked-src') || !img.complete || !img.naturalWidth || seen.has(src)) continue
    seen.add(src)
    const px = img.naturalWidth * img.naturalHeight
    bytes += px * 4
    const kind = imageKind(src)
    if (kind === 'оригинал') originals++
    if (px > best) {
      best = px
      biggest = `${img.naturalWidth}×${img.naturalHeight} ${kind}`
    }
  }
  let canvas = 0
  for (const c of Array.from(document.getElementsByTagName('canvas'))) canvas += c.width * c.height * 4
  return { imgMB: Math.round(bytes / 1048576), originals, biggest, canvasMB: Math.round(canvas / 1048576), parked: document.querySelectorAll('img[data-parked-src]').length }
}

export function weightText(w: Weight | undefined): string {
  if (!w) return ''
  return `; картинки ~${w.imgMB} МБ (оригиналов ${w.originals}${w.biggest ? `, крупнейшая ${w.biggest}` : ''}), холсты ~${w.canvasMB} МБ, отпущено ${w.parked}`
}

// How this page was opened: a fresh visit, a reload, or back/forward.
function navigationType(): string {
  return (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ?? '?'
}

function heapMB(): number | null {
  const m = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
  return m ? Math.round(m.usedJSHeapSize / 1048576) : null
}

// What the dead page drew: the report used to name the NEW page's map, which does not exist yet
// when it reports, so «лёгкая карта» was missing from 70 of 71 reports (26.10) and it was unknown
// whether the phones that were discarded again were already on the light map.
function mapLabel(light: boolean | null | undefined): string {
  return light ? 'лёгкая карта' : light === false ? 'полная карта' : 'карта не создана'
}

function platform(light: boolean | null | undefined): string {
  const tg = window.Telegram?.WebApp as { platform?: string; version?: string } | undefined
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  // Outside Telegram the script still answers, with platform «unknown».
  const inTelegram = !!tg?.platform && tg.platform !== 'unknown'
  return [inTelegram ? `Telegram ${tg?.platform} ${tg?.version ?? ''}`.trim() : standalone ? 'главный экран' : 'браузер (не Telegram)', `${innerWidth}×${innerHeight}`, `dpr ${realPixelRatio()}`, mapLabel(light)].filter(Boolean).join(', ')
}

// `report` is how the super admins hear of it (lib/supabase/queries/errors.ts reportClientError).
export function installCrashBeacon(report: (message: string) => void): () => void {
  const prev = read()
  const now = Date.now()
  // The page beats every 15 s while it is in front. A last beat minutes old means the page
  // was not running — the player had left (iOS freezes the page without a word, then
  // discards it) — so the relaunch is not a crash in front of them and is not reported.
  if (prev && !prev.clean && now - prev.at < AWAY_AFTER_MS) void stillAlive(prev.started).then((alive) => {
    if (alive) return
    // The system discarded the page in front of the player: this phone is short of memory,
    // so its map starts lighter from now on (lib/mapbox/lightMode.ts).
    markDeviceStrained()
    let last = 0
    try {
      last = Number(localStorage.getItem(REPORTED_KEY) ?? 0)
    } catch {}
    if (now - last > REPORT_EVERY_MS) {
      try {
        localStorage.setItem(REPORTED_KEY, String(now))
      } catch {}
      const lived = Math.round((prev.at - prev.started) / 1000)
      report(
        `страница сброшена без ухода в фон: экран ${prev.screen}${prev.layer ? ` (поверх: ${prev.layer})` : ''}; жила ${lived} с, последний сигнал ${Math.round((now - prev.at) / 1000)} с назад; ` +
          `узлов ${prev.nodes}, экранов ${prev.screens}, canvas ${prev.canvases}${prev.images !== undefined ? `, картинок ${prev.images}` : ''}${prev.heapMB !== null ? `, куча ${prev.heapMB} МБ` : ''}${weightText(prev.memory)}; открыта как ${prev.nav ?? '?'}; версия ${prev.ver ?? '?'}${prev.ver && prev.ver !== BUILD ? `, теперь ${BUILD}` : ''}; ${platform(prev.light)}${prev.trail ? `; путь: ${prev.trail}` : ''}`
      )
    }
  })

  const started = now
  holdPageLock(started)
  const navType = navigationType()
  // The last few screens and when (seconds since launch): how the player got here.
  const trail: string[] = []
  const beat = (clean: boolean) => {
    const screen = activeScreen()
    const name = screen.replace('screen-', '')
    if (trail[trail.length - 1]?.split('@')[0] !== name) {
      trail.push(`${name}@${Math.round((Date.now() - started) / 1000)}`)
      if (trail.length > 5) trail.shift()
    }
    write({
      screen,
      layer: openLayer(),
      at: Date.now(),
      started,
      clean,
      nodes: document.getElementsByTagName('*').length,
      canvases: document.getElementsByTagName('canvas').length,
      // Screens with something mounted in them: every screen has its wrapper from the start (29),
      // so counting the wrappers said nothing.
      screens: Array.from(document.querySelectorAll('.screen')).filter((s) => s.childElementCount > 0).length,
      images: document.getElementsByTagName('img').length,
      heapMB: heapMB(),
      nav: navType,
      trail: trail.join(' → '),
      ver: BUILD,
      light: lightMapState(),
      memory: pageWeight(),
    })
  }
  beat(false)
  let timer = 0
  // Set aside by Telegram (collapsed): the page may still say «visible», but no signal.
  let away = false
  const tick = () => {
    if (document.visibilityState === 'visible' && !away) beat(false)
    timer = window.setTimeout(tick, Date.now() - started < EARLY_FOR_MS ? HEARTBEAT_EARLY_MS : HEARTBEAT_MS)
  }
  timer = window.setTimeout(tick, HEARTBEAT_EARLY_MS)
  // A screen change is worth a note at once: it is what the report names. So is a sheet or viewer opened over it
  // (lib/overlayWatch.ts marks <html> with has-modal / has-lightbox).
  const root = document.querySelector('.screens') ?? document.body
  let pending = 0
  const observer = new MutationObserver(() => {
    window.clearTimeout(pending)
    pending = window.setTimeout(() => {
      // 13.12.2026: only while in front. A window that closes as the player leaves (the «open in Telegram»
      // link closes its sheet 0.3 s after the tap) used to write «running» 0.4 s later, over the «left
      // cleanly» mark: the page then died in the background and the next launch reported it as killed in front.
      if (!away && document.visibilityState === 'visible') beat(false)
    }, 400)
  })
  observer.observe(root, { attributes: true, attributeFilter: ['class'], subtree: true })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') window.clearTimeout(pending)
    beat(document.visibilityState === 'hidden')
  }
  const onHide = () => {
    window.clearTimeout(pending)
    beat(true)
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', onHide)
  document.addEventListener('freeze', onHide)
  // Telegram's «collapse» (the chevron beside «Закрыть») and leaving Telegram do not
  // always reach the page as a visibility change; its own events do. A page that was
  // set aside this way and thrown away later is not a crash in front of the player.
  const tg = window.Telegram?.WebApp as { onEvent?: (e: string, f: () => void) => void; offEvent?: (e: string, f: () => void) => void } | undefined
  const onDeactivated = () => {
    away = true
    beat(true)
  }
  const onActivated = () => {
    away = false
    beat(false)
  }
  tg?.onEvent?.('deactivated', onDeactivated)
  tg?.onEvent?.('activated', onActivated)
  return () => {
    tg?.offEvent?.('deactivated', onDeactivated)
    tg?.offEvent?.('activated', onActivated)
    document.removeEventListener('freeze', onHide)
    window.clearTimeout(timer)
    window.clearTimeout(pending)
    observer.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', onHide)
  }
}

import { ImageResponse } from 'next/og'
import { createAdminClient } from '@/lib/supabase/admin'
import { translate, type Lang } from '@/lib/i18n/core'
import { ru } from '@/lib/i18n/ru'
import { nameInitials } from '@/lib/initials'
import { mapYearRecap } from '@/lib/supabase/queries/newYearMap'

// «Мой год в RANGE» → «В историю» (Новый год, 04.12.2026): карточка 1080×1920 с итогами 2026 года игрока, та же
// раскладка, что у последнего слайда (components/app-shell/newyear/YearRecap.tsx, YearCard). Данные — функция базы
// _ny_year_recap (supabase-drafts/new-year-2027/01_new_year.sql), её зовёт только сервер (service role).
// Telegram просит для истории открытую https-картинку, поэтому это обычный GET, как у app/api/species-story; цифры
// публичны (уловы и сектора и так видны всем). ?lang=ru|en|ka&v=<что-то, меняется с цифрами>.

const W = 1080
const H = 1920

const T: Record<Lang, { kicker: string; catches: string; species: string; sectors: string; coins: string; fav: (n: string) => string; clan: (n: string) => string; wish: string; days: (n: number) => string }> = {
  ru: { kicker: 'Мой 2026 в RANGE', catches: 'уловов', species: 'видов', sectors: 'секторов', coins: 'монет', fav: (n) => `Чаще всего клевал: ${n}`, clan: (n) => `Клан «${n}»`, wish: 'С Новым годом! Клёва в 2027-м', days: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дня' : 'дней'} на воде` },
  en: { kicker: 'My 2026 in RANGE', catches: 'catches', species: 'species', sectors: 'sectors', coins: 'coins', fav: (n) => `Bit most: ${n}`, clan: (n) => `Clan «${n}»`, wish: 'Happy New Year! Tight lines in 2027', days: (n) => `${n} ${n === 1 ? 'day' : 'days'} on the water` },
  ka: { kicker: 'ჩემი 2026 RANGE-ში', catches: 'დაჭერა', species: 'სახეობა', sectors: 'სექტორი', coins: 'მონეტა', fav: (n) => `ყველაზე ხშირად კბენდა: ${n}`, clan: (n) => `კლანი «${n}»`, wish: 'გილოცავ ახალ წელს! კარგ კბენას 2027-ში', days: (n) => `${n} დღე წყალზე` },
}

const fontCache = new Map<string, Promise<ArrayBuffer>>()
function googleFont(family: string, weight: number): Promise<ArrayBuffer> {
  const key = `${family}:${weight}`
  let p = fontCache.get(key)
  if (!p) {
    p = fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}`, { headers: { 'User-Agent': 'Mozilla/4.0' } })
      .then((r) => r.text())
      .then((css) => {
        const url = /src: url\(([^)]+)\) format\('truetype'\)/.exec(css)?.[1]
        if (!url) throw new Error(`no ttf for ${family}`)
        return fetch(url).then((r) => r.arrayBuffer())
      })
    p.catch(() => fontCache.delete(key))
    fontCache.set(key, p)
  }
  return p
}

let logoCache: Promise<string> | null = null
function logo(origin: string): Promise<string> {
  if (!logoCache) {
    logoCache = fetch(`${origin}/brand/logo_2.svg`)
      .then((r) => r.text())
      .then((svg) => `data:image/svg+xml;base64,${Buffer.from(svg.replace(/class="cls-1"/g, 'fill="#FFFFFF"')).toString('base64')}`)
    logoCache.catch(() => (logoCache = null))
  }
  return logoCache
}

async function dataUrl(url: string | null): Promise<string | null> {
  if (!url) return null
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const type = res.headers.get('content-type') ?? 'image/png'
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`
  } catch {
    return null
  }
}

// Снежинки на фоне: постоянные места, без случайных чисел.
const FLAKES = Array.from({ length: 40 }, (_, i) => ({ x: (i * 271) % W, y: (i * 467) % H, r: 3 + ((i * 7) % 6), a: 0.25 + ((i * 13) % 50) / 100 }))

export async function GET(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return new Response('bad user id', { status: 400 })
  const url = new URL(request.url)
  const lang = (['ru', 'en', 'ka'].includes(url.searchParams.get('lang') ?? '') ? url.searchParams.get('lang') : 'ru') as Lang
  const t = T[lang]

  const admin = createAdminClient()
  const { data, error } = await (admin.rpc as unknown as (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>)('_ny_year_recap', { p_user: userId, p_year: 2026 })
  if (error || !data || typeof data !== 'object') return new Response('not found', { status: 404 })
  const d = mapYearRecap(data as Parameters<typeof mapYearRecap>[0])
  const name = d.name ?? 'RANGE'
  const fav = d.topSpecies[0]
  const favName = fav ? (lang !== 'ru' && fav.key in ru.species ? translate(lang, `species.${fav.key}` as never) : fav.name) : null

  try {
    const [logoSrc, avatar, display, body, georgian] = await Promise.all([
      logo(url.origin),
      dataUrl(d.avatarUrl),
      googleFont('Oswald', 700),
      googleFont('Manrope', 800),
      lang === 'ka' ? googleFont('Noto Sans Georgian', 800) : Promise.resolve(null),
    ])
    const fonts = [
      { name: 'Oswald', data: display, weight: 700 as const, style: 'normal' as const },
      { name: 'Manrope', data: body, weight: 800 as const, style: 'normal' as const },
      ...(georgian ? [{ name: 'Noto Sans Georgian', data: georgian, weight: 800 as const, style: 'normal' as const }] : []),
    ]
    const bodyFont = georgian ? 'Manrope, "Noto Sans Georgian"' : 'Manrope'
    const stats: [number, string][] = [
      [d.catches, t.catches],
      [d.species, t.species],
      [d.sectorsTaken, t.sectors],
      [d.coinsEarned, t.coins],
    ]

    return new ImageResponse(
      (
        <div style={{ width: W, height: H, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', color: '#fff', fontFamily: bodyFont, background: 'linear-gradient(160deg,#C8211A 0%,#8E140E 55%,#4E0906 100%)' }}>
          {FLAKES.map((f, i) => (
            <div key={i} style={{ position: 'absolute', left: f.x, top: f.y, width: f.r * 2, height: f.r * 2, borderRadius: f.r, background: '#fff', opacity: f.a }} />
          ))}
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse draws plain <img> */}
          <img src={logoSrc} width={280} height={80} style={{ marginTop: 130 }} alt="" />
          <div style={{ display: 'flex', marginTop: 70, fontSize: 40, letterSpacing: 8, textTransform: 'uppercase', color: '#FFD25E' }}>{t.kicker}</div>
          <div style={{ display: 'flex', marginTop: 60, width: 240, height: 240, borderRadius: 120, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', background: '#FC5200', border: '10px solid rgba(255,255,255,0.9)', fontSize: 96 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse draws plain <img> */}
            {avatar ? <img src={avatar} width={240} height={240} style={{ objectFit: 'cover' }} alt="" /> : nameInitials(name, 2)}
          </div>
          <div style={{ display: 'flex', marginTop: 34, fontSize: 64, maxWidth: 900, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{name}</div>
          {d.days > 0 && <div style={{ display: 'flex', marginTop: 10, fontSize: 36, opacity: 0.85 }}>{t.days(d.days)}</div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 28, marginTop: 70, width: 900 }}>
            {stats.map(([n, label], i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 430, padding: '36px 20px', borderRadius: 40, background: 'rgba(255,255,255,0.12)' }}>
                <span style={{ fontFamily: 'Oswald', fontSize: 120, lineHeight: 1 }}>{n.toLocaleString('ru-RU')}</span>
                <span style={{ marginTop: 10, fontSize: 32, letterSpacing: 4, textTransform: 'uppercase', opacity: 0.8 }}>{label}</span>
              </div>
            ))}
          </div>
          {favName && <div style={{ display: 'flex', marginTop: 60, fontSize: 40, opacity: 0.9 }}>{t.fav(favName)}</div>}
          {d.clan && <div style={{ display: 'flex', marginTop: 16, fontSize: 36, opacity: 0.8 }}>{t.clan(d.clan.name)}</div>}
          <div style={{ display: 'flex', position: 'absolute', bottom: 170, fontSize: 52, color: '#FFD25E' }}>{t.wish}</div>
          <div style={{ display: 'flex', position: 'absolute', bottom: 90, fontSize: 30, opacity: 0.6 }}>catchrange.com</div>
        </div>
      ),
      { width: W, height: H, fonts, headers: { 'Cache-Control': 'public, max-age=300, s-maxage=600' } },
    )
  } catch (e) {
    console.error('year story image failed', e)
    return new Response('failed to draw the story', { status: 500 })
  }
}

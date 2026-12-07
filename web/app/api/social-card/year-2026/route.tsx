import { ImageResponse } from 'next/og'
import { createAdminClient } from '@/lib/supabase/admin'
import { fmtNumber, liveCounts } from '@/lib/livePlaceholders'

// «Итоги 2026» for the New Year post (00:00 1.01.2027 Batumi), 1080×1350 like the week cards (tools/social-week/lib.py
// rows): exact numbers instead of the rounded «больше 2000» of a card drawn weeks before (owner, 07.12.2026).
// ?players=&catches_total=&species=&sectors=&likes=&clans= — numbers frozen when the preview is made (lib/livePlaceholders,
// the post's media url holds {players}… placeholders); a missing or non-numeric one is read from the database now.
// One accent colour, the tag's blue (owner: no third colour on a card).

const W = 1080
const H = 1350
const BLUE = '#4CC9F0'
const INK = '#0B1030'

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

function pluralRu(n: number, [one, few, many]: [string, string, string]): string {
  const m100 = n % 100
  const m10 = m100 % 10
  if (m100 >= 11 && m100 <= 14) return many
  return m10 === 1 ? one : m10 >= 2 && m10 <= 4 ? few : many
}

const KEYS = ['players', 'catches_total', 'species', 'sectors', 'likes', 'clans'] as const
type Key = (typeof KEYS)[number]

// Snow: x, y, size, opacity — the same quiet dots as the week cards.
const SNOW: [number, number, number, number][] = [
  [600, 215, 14, 0.35],
  [930, 200, 18, 0.45],
  [760, 260, 9, 0.3],
  [1010, 330, 10, 0.3],
  [40, 420, 11, 0.3],
  [1030, 640, 13, 0.35],
  [30, 880, 9, 0.3],
  [1040, 1010, 12, 0.3],
  [30, 1180, 13, 0.35],
  [900, 1240, 16, 0.4],
  [700, 1290, 10, 0.3],
  [990, 1300, 9, 0.3],
]

export async function GET(req: Request) {
  const url = new URL(req.url)
  const given: Partial<Record<Key, number>> = {}
  for (const k of KEYS) {
    const v = url.searchParams.get(k)
    if (v && /^\d{1,9}$/.test(v)) given[k] = Number(v)
  }
  const frozen = KEYS.every((k) => given[k] !== undefined)
  const n: Record<Key, number> = frozen ? (given as Record<Key, number>) : { ...(await liveCounts(createAdminClient())), ...given }

  const rows: [number, string][] = [
    [n.players, pluralRu(n.players, ['игрок', 'игрока', 'игроков'])],
    [n.catches_total, `${pluralRu(n.catches_total, ['улов', 'улова', 'уловов'])} с сентября`],
    [n.species, `${pluralRu(n.species, ['вид', 'вида', 'видов'])} рыбы`],
    [n.sectors, pluralRu(n.sectors, ['захваченный сектор', 'захваченных сектора', 'захваченных секторов'])],
    [n.likes, pluralRu(n.likes, ['лайк уловам', 'лайка уловам', 'лайков уловам'])],
    [n.clans, pluralRu(n.clans, ['клан', 'клана', 'кланов'])],
  ]

  const [semi, bold] = await Promise.all([googleFont('Manrope', 600), googleFont('Manrope', 800)])
  const logo = await fetch(new URL('/social/logo_white.svg', url.origin))
    .then(async (r) => (r.ok ? `data:image/svg+xml;base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}` : null))
    .catch(() => null)

  return new ImageResponse(
    <div
      style={{
        width: W,
        height: H,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        background: `linear-gradient(170deg, ${INK} 0%, #1B2A6B 100%)`,
        color: '#fff',
        fontFamily: 'Manrope',
        padding: 72,
      }}
    >
      {SNOW.map(([x, y, s, o], i) => (
        <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: s, background: `rgba(255,255,255,${o})` }} />
      ))}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 96 }}>
        {logo ? <img src={logo} height={72} width={250} alt="" /> : <div style={{ fontSize: 60, fontWeight: 800 }}>RANGE</div>}
        <div style={{ display: 'flex', background: '#fff', color: INK, fontWeight: 800, fontSize: 40, padding: '20px 36px', borderRadius: 60 }}>
          catchrange.com
        </div>
      </div>
      <div style={{ display: 'flex', marginTop: 32 }}>
        <div
          style={{ display: 'flex', background: BLUE, color: INK, fontWeight: 800, fontSize: 34, letterSpacing: 3.4, padding: '14px 30px', borderRadius: 50 }}
        >
          ИТОГИ 2026
        </div>
      </div>
      <div style={{ display: 'flex', marginTop: 26, fontWeight: 800, fontSize: 104, letterSpacing: -3, lineHeight: 1 }}>С Новым годом!</div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 50 }}>
        {rows.map(([num, label]) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', height: 110 }}>
            <div style={{ display: 'flex', width: 330, fontWeight: 800, fontSize: 92, color: BLUE, letterSpacing: -2 }}>{fmtNumber(num)}</div>
            <div style={{ display: 'flex', fontWeight: 800, fontSize: 44 }}>{label}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: 72, bottom: 72, fontWeight: 800, fontSize: 44, lineHeight: 1.25 }}>
        <div style={{ display: 'flex' }}>Спасибо, что вы с нами.</div>
        <div style={{ display: 'flex' }}>Пусть в 2027 клюёт!</div>
      </div>
    </div>,
    {
      width: W,
      height: H,
      fonts: [
        { name: 'Manrope', data: semi, weight: 600, style: 'normal' },
        { name: 'Manrope', data: bold, weight: 800, style: 'normal' },
      ],
      headers: { 'Cache-Control': frozen ? 'public, max-age=31536000, immutable' : 'no-store' },
    },
  )
}

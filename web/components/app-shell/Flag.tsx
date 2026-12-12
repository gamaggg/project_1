import type { CountryId } from '@/lib/data/city'

// Country flags as small inline SVGs: the same on every phone (emoji flags are drawn as two
// letters on some systems), and no image to load. A rounded sticker, 3:2: the corners are cut by the
// svg's own border-radius (.flag in globals.css), not a clipPath with an id — several flags of one
// country sit on the page at once (every mounted screen), and url(#id) takes the first one in the
// document, which may be on a hidden screen, where it clips everything away.
// The flags of wave 4's countries (11.12.2026), simplified to read at 18 px: stripes and the one sign that
// tells a flag apart (Turkey's crescent, Kyrgyzstan's sun); no fine emblems.
const star = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const d = i % 2 ? r * 0.4 : r
    return `${(x + d * Math.cos(a)).toFixed(2)},${(y + d * Math.sin(a)).toFixed(2)}`
  }).join(' ')
const h3 = (a: string, b: string, c: string) => (
  <>
    <rect width="30" height="7" fill={a} />
    <rect y="6.67" width="30" height="6.67" fill={b} />
    <rect y="13.33" width="30" height="6.67" fill={c} />
  </>
)
const v3 = (a: string, b: string, c: string) => (
  <>
    <rect width="10.2" height="20" fill={a} />
    <rect x="10" width="10.2" height="20" fill={b} />
    <rect x="20" width="10" height="20" fill={c} />
  </>
)
const MORE: Partial<Record<CountryId, React.ReactNode>> = {
  // Crimea is not a country in the list (12.12.2026): no flag of anyone, a neutral grey badge with a wave.
  crimea: (
    <>
      <rect width="30" height="20" fill="#E6E9ED" />
      <path d="M4 12.5q2.75-3 5.5 0t5.5 0 5.5 0 5.5 0" fill="none" stroke="#8A94A3" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  kz: (
    <>
      <rect width="30" height="20" fill="#00AFCA" />
      <circle cx="15.5" cy="8.6" r="3.6" fill="#FEC50C" />
      <path d="M10.5 13.2q5 2.6 10 0l-.6 1.4q-4.4 2-8.8 0z" fill="#FEC50C" />
      <rect x="2" y="1.5" width="1.4" height="17" fill="#FEC50C" />
    </>
  ),
  kg: (
    <>
      <rect width="30" height="20" fill="#E8112D" />
      {Array.from({ length: 20 }, (_, i) => {
        const a = (i * Math.PI) / 10
        return <line key={i} x1={15} y1={10} x2={15 + 6.4 * Math.cos(a)} y2={10 + 6.4 * Math.sin(a)} stroke="#FFEF00" strokeWidth="0.9" />
      })}
      <circle cx="15" cy="10" r="3.6" fill="#FFEF00" />
      <circle cx="15" cy="10" r="2.6" fill="none" stroke="#E8112D" strokeWidth="0.7" />
    </>
  ),
  uz: (
    <>
      <rect width="30" height="7" fill="#0099B5" />
      <rect y="6.67" width="30" height="6.67" fill="#FFFFFF" />
      <rect y="13.33" width="30" height="6.67" fill="#1EB53A" />
      <rect y="6.3" width="30" height="0.6" fill="#CE1126" />
      <rect y="13.1" width="30" height="0.6" fill="#CE1126" />
      <circle cx="5" cy="3.4" r="2.2" fill="#FFFFFF" />
      <circle cx="5.9" cy="3.4" r="1.9" fill="#0099B5" />
      <polygon points={star(9.2, 2.2, 0.7)} fill="#FFFFFF" />
      <polygon points={star(11.2, 2.2, 0.7)} fill="#FFFFFF" />
      <polygon points={star(9.2, 4.4, 0.7)} fill="#FFFFFF" />
      <polygon points={star(11.2, 4.4, 0.7)} fill="#FFFFFF" />
    </>
  ),
  tj: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect width="30" height="5.7" fill="#CC0000" />
      <rect y="14.3" width="30" height="5.7" fill="#006600" />
      <path d="M12.6 11.4h4.8l.5-2.2-1.2.8-1.7-1.6-1.7 1.6-1.2-.8z" fill="#F8C300" />
      <path d="M11.6 9.2q3.4-3.4 6.8 0" fill="none" stroke="#F8C300" strokeWidth="0.6" />
    </>
  ),
  tm: (
    <>
      <rect width="30" height="20" fill="#00843D" />
      <rect x="3.2" width="4.6" height="20" fill="#D22630" />
      {[3, 7, 11, 15].map((y) => (
        <circle key={y} cx="5.5" cy={y + 1} r="1.3" fill="none" stroke="#FFC72C" strokeWidth="0.5" />
      ))}
      <circle cx="12.6" cy="5" r="2.6" fill="#FFFFFF" />
      <circle cx="13.6" cy="4.6" r="2.3" fill="#00843D" />
      <polygon points={star(15.8, 3.2, 0.6)} fill="#FFFFFF" />
      <polygon points={star(16.4, 5.2, 0.6)} fill="#FFFFFF" />
      <polygon points={star(15.2, 6.8, 0.6)} fill="#FFFFFF" />
    </>
  ),
  mn: (
    <>
      {v3('#C4272F', '#015197', '#C4272F')}
      <circle cx="5.1" cy="5.2" r="1.1" fill="#F9CF02" />
      <rect x="3.3" y="7.2" width="3.6" height="0.8" fill="#F9CF02" />
      <rect x="3.3" y="8.6" width="0.8" height="6.6" fill="#F9CF02" />
      <rect x="6.1" y="8.6" width="0.8" height="6.6" fill="#F9CF02" />
      <circle cx="5.1" cy="11.9" r="1.3" fill="#F9CF02" />
      <rect x="3.3" y="15.8" width="3.6" height="0.8" fill="#F9CF02" />
    </>
  ),
  by: (
    <>
      <rect width="30" height="13.4" fill="#C8313E" />
      <rect y="13.3" width="30" height="6.7" fill="#4AA657" />
      <rect width="4.4" height="20" fill="#FFFFFF" />
      {[1.6, 5.6, 9.6, 13.6, 17.6].map((y) => (
        <path key={y} d={`M2.2 ${y - 1.4}l1.4 1.4-1.4 1.4-1.4-1.4z`} fill="#C8313E" />
      ))}
    </>
  ),
  md: (
    <>
      {v3('#0046AE', '#FFD200', '#CC092F')}
      <path d="M13.2 7.4h3.6v4q0 2-1.8 2.6-1.8-.6-1.8-2.6z" fill="#8F4E1D" />
      <path d="M14 8.4h2v2.8q0 1-1 1.4-1-.4-1-1.4z" fill="#CC092F" />
    </>
  ),
  lv: (
    <>
      <rect width="30" height="20" fill="#9E3039" />
      <rect y="8" width="30" height="4" fill="#FFFFFF" />
    </>
  ),
  lt: h3('#FDB913', '#006A44', '#C1272D'),
  ee: h3('#0072CE', '#000000', '#FFFFFF'),
  rs: (
    <>
      {h3('#C6363C', '#0C4076', '#FFFFFF')}
      <path d="M8.2 5.6h5v6q0 2.6-2.5 3.6-2.5-1-2.5-3.6z" fill="#C6363C" stroke="#EDB92E" strokeWidth="0.5" />
      <rect x="10.3" y="6.6" width="0.8" height="7" fill="#FFFFFF" />
      <rect x="8.9" y="9.2" width="3.6" height="0.8" fill="#FFFFFF" />
    </>
  ),
  me: (
    <>
      <rect width="30" height="20" fill="#D3AE3B" />
      <rect x="1.2" y="1.2" width="27.6" height="17.6" fill="#C40308" />
      <path d="M15 5.2l1.6 1.4 3-1.6-.6 3 1.6.4-2.6 2.2v3.2l-3 1.6-3-1.6v-3.2l-2.6-2.2 1.6-.4-.6-3 3 1.6z" fill="#D3AE3B" />
    </>
  ),
  tr: (
    <>
      <rect width="30" height="20" fill="#E30A17" />
      <circle cx="11.2" cy="10" r="5" fill="#FFFFFF" />
      <circle cx="12.4" cy="10" r="4" fill="#E30A17" />
      <polygon points={star(18, 10, 2.2)} fill="#FFFFFF" transform="rotate(-18 18 10)" />
    </>
  ),
  cy: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <path d="M8 8.4l3.4-1 3.6.2 3.4-1.6 2.4-.4 2.8-1.2-1.4 2.2-2.6 1.2-1.2 2-3.4.6-2.6-.4-2.4.6-1.6-.8z" fill="#D57800" />
      <path d="M10.4 14.2q4.6 2.2 9.2 0" fill="none" stroke="#4E5B31" strokeWidth="0.9" />
    </>
  ),
}

export function Flag({ country, height = 18 }: { country: CountryId; height?: number }) {
  const width = Math.round((height * 3) / 2)
  return (
    <svg className="flag" width={width} height={height} viewBox="0 0 30 20" aria-hidden role="img">
      <g>
        {MORE[country] ?? (country === 'ru' ? (
          <>
            <rect width="30" height="7" fill="#FFFFFF" />
            <rect y="6.67" width="30" height="6.67" fill="#1C57A5" />
            <rect y="13.33" width="30" height="6.67" fill="#D52B1E" />
          </>
        ) : country === 'ua' ? (
          <>
            <rect width="30" height="10" fill="#0057B7" />
            <rect y="10" width="30" height="10" fill="#FFD700" />
          </>
        ) : country === 'am' ? (
          <>
            <rect width="30" height="7" fill="#D90012" />
            <rect y="6.67" width="30" height="6.67" fill="#0033A0" />
            <rect y="13.33" width="30" height="6.67" fill="#F2A800" />
          </>
        ) : country === 'az' ? (
          <>
            <rect width="30" height="7" fill="#00B5E2" />
            <rect y="6.67" width="30" height="6.67" fill="#EF3340" />
            <rect y="13.33" width="30" height="6.67" fill="#509E2F" />
            <circle cx="14.2" cy="10" r="2.6" fill="#FFFFFF" />
            <circle cx="14.9" cy="10" r="2.1" fill="#EF3340" />
            <path d="M17.6 8.4l.37 1.06 1.12.02-.9.68.33 1.07-.92-.64-.92.64.33-1.07-.9-.68 1.12-.02z" fill="#FFFFFF" />
          </>
        ) : country === 'bg' ? (
          <>
            <rect width="30" height="7" fill="#FFFFFF" />
            <rect y="6.67" width="30" height="6.67" fill="#00966E" />
            <rect y="13.33" width="30" height="6.67" fill="#D62612" />
          </>
        ) : (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            <rect x="13" width="4" height="20" fill="#E8112D" />
            <rect y="8" width="30" height="4" fill="#E8112D" />
            {[
              [6.5, 4],
              [23.5, 4],
              [6.5, 16],
              [23.5, 16],
            ].map(([x, y]) => (
              <g key={`${x}-${y}`} fill="#E8112D">
                <rect x={x - 0.8} y={y - 2.4} width="1.6" height="4.8" />
                <rect x={x - 2.4} y={y - 0.8} width="4.8" height="1.6" />
              </g>
            ))}
          </>
        ))}
      </g>
      <rect width="30" height="20" rx="3" fill="none" stroke="rgba(23,24,27,0.18)" />
    </svg>
  )
}

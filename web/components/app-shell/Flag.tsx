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
  // Wave 6 (14.12.2026): 30 more countries, simplified the same way (stripes, crosses, one sign).
  at: h3('#C8102E', '#FFFFFF', '#C8102E'),
  de: h3('#000000', '#DD0000', '#FFCE00'),
  hu: h3('#CD2A3E', '#FFFFFF', '#436F4D'),
  nl: h3('#AE1C28', '#FFFFFF', '#21468B'),
  lu: h3('#EF3340', '#FFFFFF', '#00A3E0'),
  be: v3('#000000', '#FDDA24', '#EF3340'),
  fr: v3('#002654', '#FFFFFF', '#CE1126'),
  it: v3('#009246', '#FFFFFF', '#CE2B37'),
  ro: v3('#002B7F', '#FCD116', '#CE1126'),
  pl: (
    <>
      <rect width="30" height="10" fill="#FFFFFF" />
      <rect y="10" width="30" height="10" fill="#DC143C" />
    </>
  ),
  es: (
    <>
      <rect width="30" height="20" fill="#AA151B" />
      <rect y="5" width="30" height="10" fill="#F1BF00" />
    </>
  ),
  dk: (
    <>
      <rect width="30" height="20" fill="#C8102E" />
      <rect x="9" width="3" height="20" fill="#FFFFFF" />
      <rect y="8.5" width="30" height="3" fill="#FFFFFF" />
    </>
  ),
  se: (
    <>
      <rect width="30" height="20" fill="#006AA7" />
      <rect x="9" width="3.4" height="20" fill="#FECC02" />
      <rect y="8.3" width="30" height="3.4" fill="#FECC02" />
    </>
  ),
  fi: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect x="8.5" width="4" height="20" fill="#002F6C" />
      <rect y="8" width="30" height="4" fill="#002F6C" />
    </>
  ),
  no: (
    <>
      <rect width="30" height="20" fill="#BA0C2F" />
      <rect x="8" width="6" height="20" fill="#FFFFFF" />
      <rect y="7" width="30" height="6" fill="#FFFFFF" />
      <rect x="9.5" width="3" height="20" fill="#00205B" />
      <rect y="8.5" width="30" height="3" fill="#00205B" />
    </>
  ),
  ch: (
    <>
      <rect width="30" height="20" fill="#DA291C" />
      <rect x="13.4" y="4" width="3.2" height="12" fill="#FFFFFF" />
      <rect x="9" y="8.4" width="12" height="3.2" fill="#FFFFFF" />
    </>
  ),
  gr: (
    <>
      {Array.from({ length: 9 }, (_, i) => <rect key={i} y={(i * 20) / 9} width="30" height={20 / 9 + 0.05} fill={i % 2 ? '#FFFFFF' : '#0D5EAF'} />)}
      <rect width="11.1" height="11.1" fill="#0D5EAF" />
      <rect x="4.45" width="2.2" height="11.1" fill="#FFFFFF" />
      <rect y="4.45" width="11.1" height="2.2" fill="#FFFFFF" />
    </>
  ),
  pt: (
    <>
      <rect width="30" height="20" fill="#DA291C" />
      <rect width="12" height="20" fill="#046A38" />
      <circle cx="12" cy="10" r="3.6" fill="#FFE900" />
      <circle cx="12" cy="10" r="2.2" fill="#DA291C" />
    </>
  ),
  cz: (
    <>
      <rect width="30" height="10" fill="#FFFFFF" />
      <rect y="10" width="30" height="10" fill="#D7141A" />
      <path d="M0 0L15 10L0 20z" fill="#11457E" />
    </>
  ),
  sk: (
    <>
      {h3('#FFFFFF', '#0B4EA2', '#EE1C25')}
      <path d="M6 4.5h7v7q0 3.5-3.5 5q-3.5-1.5-3.5-5z" fill="#EE1C25" stroke="#FFFFFF" strokeWidth="0.6" />
      <rect x="9" y="6" width="1" height="7" fill="#FFFFFF" />
      <rect x="7.6" y="8" width="3.8" height="1" fill="#FFFFFF" />
    </>
  ),
  si: (
    <>
      {h3('#FFFFFF', '#0000FF', '#FF0000')}
      <path d="M6 3.5h5v5q0 3-2.5 4q-2.5-1-2.5-4z" fill="#0000FF" stroke="#FF0000" strokeWidth="0.5" />
    </>
  ),
  hr: (
    <>
      {h3('#FF0000', '#FFFFFF', '#171796')}
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x={12 + (i % 3) * 2} y={6 + Math.floor(i / 3) * 2} width="2" height="2" fill={(i + Math.floor(i / 3)) % 2 ? '#FFFFFF' : '#FF0000'} />)}
    </>
  ),
  al: (
    <>
      <rect width="30" height="20" fill="#E41E20" />
      <path d="M15 5l2.4 2.2 3.4-1.4-1.6 3.4 2.4 2.6-3.6-.2-1.4 3.6-1.6-2.8-1.6 2.8-1.4-3.6-3.6.2 2.4-2.6-1.6-3.4 3.4 1.4z" fill="#000000" />
    </>
  ),
  ba: (
    <>
      <rect width="30" height="20" fill="#002395" />
      <path d="M9 0h12v20z" fill="#FECB00" />
      {Array.from({ length: 6 }, (_, i) => <polygon key={i} points={star(8 + i * 2.1, 1.8 + i * 3.2, 1)} fill="#FFFFFF" />)}
    </>
  ),
  lb: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect width="30" height="5" fill="#ED1C24" />
      <rect y="15" width="30" height="5" fill="#ED1C24" />
      <path d="M15 6.2l3 5.2h-1.8l2 2.6h-6.4l2-2.6H12z" fill="#00A651" />
    </>
  ),
  vn: (
    <>
      <rect width="30" height="20" fill="#DA251D" />
      <polygon points={star(15, 10.3, 5.2)} fill="#FFFF00" />
    </>
  ),
  kh: (
    <>
      <rect width="30" height="20" fill="#032EA1" />
      <rect y="5" width="30" height="10" fill="#E00025" />
      <path d="M10 13.5h10v-1.3h-1v-1.5h-1v-2h-.8l-.6-1.5h-.6v-1.2l-1-1-1 1v1.2h-.6l-.6 1.5H12v2h-1v1.5h-1z" fill="#FFFFFF" />
    </>
  ),
  th: (
    <>
      <rect width="30" height="20" fill="#A51931" />
      <rect y="3.33" width="30" height="13.34" fill="#F4F5F8" />
      <rect y="6.67" width="30" height="6.66" fill="#2D2A4A" />
    </>
  ),
  my: (
    <>
      {Array.from({ length: 14 }, (_, i) => <rect key={i} y={(i * 20) / 14} width="30" height={20 / 14 + 0.05} fill={i % 2 ? '#FFFFFF' : '#CC0001'} />)}
      <rect width="15" height="11.43" fill="#010066" />
      <circle cx="5.6" cy="5.7" r="3.6" fill="#FFCC00" />
      <circle cx="6.6" cy="5.7" r="3" fill="#010066" />
      <polygon points={star(11, 5.7, 2.4)} fill="#FFCC00" />
    </>
  ),
  sg: (
    <>
      <rect width="30" height="10" fill="#EF3340" />
      <rect y="10" width="30" height="10" fill="#FFFFFF" />
      <circle cx="6.2" cy="5" r="3.3" fill="#FFFFFF" />
      <circle cx="7.4" cy="5" r="3.1" fill="#EF3340" />
      {[[9.4, 2.6], [11.4, 3.9], [10.7, 6.3], [8.1, 6.3], [7.4, 3.9]].map(([x, y]) => <polygon key={`${x}`} points={star(x, y, 0.75)} fill="#FFFFFF" />)}
    </>
  ),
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

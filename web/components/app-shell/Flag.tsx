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
// Union Jack in a w×h box at the top-left (Britain itself; the canton of Australia and New Zealand).
const unionJack = (w: number, h: number) => (
  <g>
    <rect width={w} height={h} fill="#012169" />
    <path d={`M0 0L${w} ${h}M${w} 0L0 ${h}`} stroke="#FFFFFF" strokeWidth={h * 0.2} />
    <path d={`M0 0L${w} ${h}M${w} 0L0 ${h}`} stroke="#C8102E" strokeWidth={h * 0.08} />
    <path d={`M${w / 2} 0v${h}M0 ${h / 2}h${w}`} stroke="#FFFFFF" strokeWidth={h * 0.33} />
    <path d={`M${w / 2} 0v${h}M0 ${h / 2}h${w}`} stroke="#C8102E" strokeWidth={h * 0.2} />
  </g>
)
// Places that are not shown as anyone's country (Crimea; from 18.12.2026 Taiwan and the Falklands): a grey badge with a wave.
const neutral = (
  <>
    <rect width="30" height="20" fill="#E6E9ED" />
    <path d="M4 12.5q2.75-3 5.5 0t5.5 0 5.5 0 5.5 0" fill="none" stroke="#8A94A3" strokeWidth="1.8" strokeLinecap="round" />
  </>
)
// Every country but the six drawn in Flag below must be here: a full Record, so a missing one is a type
// error and not a silent Georgian flag (Canada was missed on 18.12.2026 and showed Georgia on the globe).
const MORE: Record<Exclude<CountryId, 'ge' | 'ru' | 'ua' | 'am' | 'az' | 'bg'>, React.ReactNode> = {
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
  // Wave 7 (18.12.2026): 56 more, simplified the same way. Taiwan and the Falklands get the neutral badge, like Crimea.
  gb: unionJack(30, 20),
  au: (
    <>
      <rect width="30" height="20" fill="#012169" />
      {unionJack(15, 10)}
      <polygon points={star(7.5, 15, 2.2)} fill="#FFFFFF" />
      {[[22.5, 4], [19.5, 9], [25.5, 8], [22.5, 16]].map(([x, y]) => <polygon key={`${x}${y}`} points={star(x, y, 1.1)} fill="#FFFFFF" />)}
    </>
  ),
  nz: (
    <>
      <rect width="30" height="20" fill="#012169" />
      {unionJack(15, 10)}
      {[[22.5, 4], [19.5, 9], [25.5, 8], [22.5, 16]].map(([x, y]) => <polygon key={`${x}${y}`} points={star(x, y, 1.3)} fill="#C8102E" stroke="#FFFFFF" strokeWidth="0.35" />)}
    </>
  ),
  ar: (
    <>
      {h3('#74ACDF', '#FFFFFF', '#74ACDF')}
      <circle cx="15" cy="10" r="2" fill="#F6B40E" />
    </>
  ),
  bs: (
    <>
      {h3('#00778B', '#FFC72C', '#00778B')}
      <path d="M0 0l11 10L0 20z" fill="#000000" />
    </>
  ),
  bh: (
    <>
      <rect width="30" height="20" fill="#CE1126" />
      <path d="M0 0h8l3 2-3 2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3 2H0z" fill="#FFFFFF" />
    </>
  ),
  bz: (
    <>
      <rect width="30" height="20" fill="#003F87" />
      <rect width="30" height="2" fill="#CE1126" />
      <rect y="18" width="30" height="2" fill="#CE1126" />
      <circle cx="15" cy="10" r="5" fill="#FFFFFF" />
      <circle cx="15" cy="10" r="4.2" fill="none" stroke="#2D8C3C" strokeWidth="0.8" />
    </>
  ),
  bo: h3('#D52B1E', '#F9E300', '#007934'),
  br: (
    <>
      <rect width="30" height="20" fill="#009C3B" />
      <path d="M15 2.2L27.4 10 15 17.8 2.6 10z" fill="#FFDF00" />
      <circle cx="15" cy="10" r="4.4" fill="#002776" />
      <path d="M10.8 9.2q4.4-1.2 8.4 1.4" fill="none" stroke="#FFFFFF" strokeWidth="0.7" />
    </>
  ),
  ve: (
    <>
      {h3('#FFCC00', '#00247D', '#CF142B')}
      {Array.from({ length: 8 }, (_, i) => { const a = Math.PI * (0.15 + (i * 0.7) / 7); return <polygon key={i} points={star(15 - 5.2 * Math.cos(a), 12.6 - 4.2 * Math.sin(a), 0.6)} fill="#FFFFFF" /> })}
    </>
  ),
  tl: (
    <>
      <rect width="30" height="20" fill="#DC241F" />
      <path d="M0 0l15 10L0 20z" fill="#FFC726" />
      <path d="M0 0l10 10L0 20z" fill="#000000" />
      <polygon points={star(3.8, 10, 2)} fill="#FFFFFF" />
    </>
  ),
  ht: (
    <>
      <rect width="30" height="10" fill="#00209F" />
      <rect y="10" width="30" height="10" fill="#D21034" />
      <rect x="11" y="6.5" width="8" height="7" fill="#FFFFFF" />
      <path d="M13 12h4l-2-3.5z" fill="#016A16" />
    </>
  ),
  gt: (
    <>
      {v3('#4997D0', '#FFFFFF', '#4997D0')}
      <circle cx="15" cy="10" r="2.6" fill="none" stroke="#6C9E41" strokeWidth="0.9" />
    </>
  ),
  hn: (
    <>
      {h3('#0073CF', '#FFFFFF', '#0073CF')}
      {[[15, 10], [11.5, 8.6], [11.5, 11.4], [18.5, 8.6], [18.5, 11.4]].map(([x, y]) => <polygon key={`${x}${y}`} points={star(x, y, 0.9)} fill="#0073CF" />)}
    </>
  ),
  do: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect width="13" height="8.5" fill="#002D62" />
      <rect x="17" y="11.5" width="13" height="8.5" fill="#002D62" />
      <rect x="17" width="13" height="8.5" fill="#CE1126" />
      <rect y="11.5" width="13" height="8.5" fill="#CE1126" />
    </>
  ),
  il: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect y="2" width="30" height="2.4" fill="#0038B8" />
      <rect y="15.6" width="30" height="2.4" fill="#0038B8" />
      <path d="M15 6.2l3.3 5.7h-6.6zM15 13.8l3.3-5.7h-6.6z" fill="none" stroke="#0038B8" strokeWidth="0.8" />
    </>
  ),
  id: (
    <>
      <rect width="30" height="10" fill="#CE1126" />
      <rect y="10" width="30" height="10" fill="#FFFFFF" />
    </>
  ),
  ie: v3('#169B62', '#FFFFFF', '#FF883E'),
  is: (
    <>
      <rect width="30" height="20" fill="#02529C" />
      <rect x="8" width="6" height="20" fill="#FFFFFF" />
      <rect y="7" width="30" height="6" fill="#FFFFFF" />
      <rect x="9.5" width="3" height="20" fill="#DC1E35" />
      <rect y="8.5" width="30" height="3" fill="#DC1E35" />
    </>
  ),
  qa: (
    <>
      <rect width="30" height="20" fill="#8A1538" />
      <path d="M0 0h9l2.4 1.1L9 2.2l2.4 1.1L9 4.4l2.4 1.1L9 6.7l2.4 1.1L9 8.9l2.4 1.1L9 11.1l2.4 1.1L9 13.3l2.4 1.1L9 15.6l2.4 1.1L9 17.8l2.4 1.1L9 20H0z" fill="#FFFFFF" />
    </>
  ),
  co: (
    <>
      <rect width="30" height="10" fill="#FCD116" />
      <rect y="10" width="30" height="5" fill="#003893" />
      <rect y="15" width="30" height="5" fill="#CE1126" />
    </>
  ),
  cr: (
    <>
      <rect width="30" height="20" fill="#002B7F" />
      <rect y="3.33" width="30" height="13.34" fill="#FFFFFF" />
      <rect y="6.67" width="30" height="6.66" fill="#CE1126" />
    </>
  ),
  cu: (
    <>
      {Array.from({ length: 5 }, (_, i) => <rect key={i} y={i * 4} width="30" height="4.05" fill={i % 2 ? '#FFFFFF' : '#002A8F'} />)}
      <path d="M0 0l13 10L0 20z" fill="#CF142B" />
      <polygon points={star(4.6, 10, 2.4)} fill="#FFFFFF" />
    </>
  ),
  mg: (
    <>
      <rect width="30" height="10" fill="#FC3D32" />
      <rect y="10" width="30" height="10" fill="#007E3A" />
      <rect width="10" height="20" fill="#FFFFFF" />
    </>
  ),
  ma: (
    <>
      <rect width="30" height="20" fill="#C1272D" />
      <polygon points={star(15, 10.4, 4.4)} fill="none" stroke="#006233" strokeWidth="0.9" />
    </>
  ),
  mx: (
    <>
      {v3('#006847', '#FFFFFF', '#CE1126')}
      <circle cx="15" cy="10" r="2.2" fill="#8C5A2B" />
    </>
  ),
  ni: (
    <>
      {h3('#0067C6', '#FFFFFF', '#0067C6')}
      <path d="M15 7.6l2.4 4.2h-4.8z" fill="none" stroke="#2D8C3C" strokeWidth="0.7" />
    </>
  ),
  ae: (
    <>
      {h3('#00732F', '#FFFFFF', '#000000')}
      <rect width="8" height="20" fill="#FF0000" />
    </>
  ),
  om: (
    <>
      <rect width="30" height="20" fill="#DB161B" />
      <rect x="9" width="21" height="6.67" fill="#FFFFFF" />
      <rect x="9" y="13.33" width="21" height="6.67" fill="#008000" />
    </>
  ),
  pa: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect x="15" width="15" height="10" fill="#DA121A" />
      <rect y="10" width="15" height="10" fill="#072357" />
      <polygon points={star(7.5, 5, 2)} fill="#072357" />
      <polygon points={star(22.5, 15, 2)} fill="#DA121A" />
    </>
  ),
  pg: (
    <>
      <rect width="30" height="20" fill="#000000" />
      <path d="M0 0h30v20z" fill="#CE1126" />
      {[[6, 9], [9, 12.5], [6, 16], [3.5, 12.5]].map(([x, y]) => <polygon key={`${x}${y}`} points={star(x, y, 1.1)} fill="#FFFFFF" />)}
      <path d="M18 5q4-1 6 2-2 0-3 1.5z" fill="#FCD116" />
    </>
  ),
  py: (
    <>
      {h3('#D52B1E', '#FFFFFF', '#0038A8')}
      <circle cx="15" cy="10" r="2.2" fill="none" stroke="#0038A8" strokeWidth="0.7" />
    </>
  ),
  pe: v3('#D91023', '#FFFFFF', '#D91023'),
  pr: (
    <>
      {Array.from({ length: 5 }, (_, i) => <rect key={i} y={i * 4} width="30" height="4.05" fill={i % 2 ? '#FFFFFF' : '#ED0000'} />)}
      <path d="M0 0l13 10L0 20z" fill="#0050F0" />
      <polygon points={star(4.6, 10, 2.4)} fill="#FFFFFF" />
    </>
  ),
  sv: (
    <>
      {h3('#0F47AF', '#FFFFFF', '#0F47AF')}
      <circle cx="15" cy="10" r="2.2" fill="none" stroke="#FFCC00" strokeWidth="0.8" />
    </>
  ),
  sr: (
    <>
      <rect width="30" height="20" fill="#377E3F" />
      <rect y="4" width="30" height="12" fill="#FFFFFF" />
      <rect y="5.6" width="30" height="8.8" fill="#B40A2D" />
      <polygon points={star(15, 10.2, 3.4)} fill="#ECC81D" />
    </>
  ),
  ca: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect width="7.5" height="20" fill="#D80621" />
      <rect x="22.5" width="7.5" height="20" fill="#D80621" />
      <path d="M15 3.2l1.3 2.5 1.4-.7-.5 3.1 1.9-1.9.4 1 2.2-.4-.8 2.3 1 .5-3.3 2.8.3 1.1-3.3-.4.1 3.5h-1.4l.1-3.5-3.3.4.3-1.1-3.3-2.8 1-.5-.8-2.3 2.2.4.4-1 1.9 1.9-.5-3.1 1.4.7z" fill="#D80621" />
    </>
  ),
  us: (
    <>
      {Array.from({ length: 13 }, (_, i) => <rect key={i} y={(i * 20) / 13} width="30" height={20 / 13 + 0.05} fill={i % 2 ? '#FFFFFF' : '#B22234'} />)}
      <rect width="12" height="10.77" fill="#3C3B6E" />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={1.6 + (i % 4) * 2.9 + ((i >> 2) % 2) * 1.4} cy={1.8 + (i >> 2) * 3.4} r="0.55" fill="#FFFFFF" />)}
    </>
  ),
  tn: (
    <>
      <rect width="30" height="20" fill="#E70013" />
      <circle cx="15" cy="10" r="5" fill="#FFFFFF" />
      <circle cx="15" cy="10" r="3.6" fill="#E70013" />
      <circle cx="16" cy="10" r="2.9" fill="#FFFFFF" />
      <polygon points={star(16.3, 10, 1.8)} fill="#E70013" />
    </>
  ),
  uy: (
    <>
      {Array.from({ length: 9 }, (_, i) => <rect key={i} y={(i * 20) / 9} width="30" height={20 / 9 + 0.05} fill={i % 2 ? '#0038A8' : '#FFFFFF'} />)}
      <rect width="11" height="11.1" fill="#FFFFFF" />
      <circle cx="5.5" cy="5.5" r="2.8" fill="#FCD116" />
    </>
  ),
  ph: (
    <>
      <rect width="30" height="10" fill="#0038A8" />
      <rect y="10" width="30" height="10" fill="#CE1126" />
      <path d="M0 0l17 10L0 20z" fill="#FFFFFF" />
      <circle cx="5.6" cy="10" r="2.2" fill="#FCD116" />
    </>
  ),
  cl: (
    <>
      <rect width="30" height="10" fill="#FFFFFF" />
      <rect y="10" width="30" height="10" fill="#D52B1E" />
      <rect width="10" height="10" fill="#0039A6" />
      <polygon points={star(5, 5, 2.6)} fill="#FFFFFF" />
    </>
  ),
  lk: (
    <>
      <rect width="30" height="20" fill="#FFBE29" />
      <rect x="1.2" y="1.2" width="3.6" height="17.6" fill="#00534E" />
      <rect x="4.8" y="1.2" width="3.6" height="17.6" fill="#EB7400" />
      <rect x="9.6" y="1.2" width="19.2" height="17.6" fill="#8D153A" />
      <path d="M15 13.5v-4l2-2 2.5 1 2 -1.5 1 2-1.5 1.5v3z" fill="#FFBE29" />
    </>
  ),
  ec: (
    <>
      <rect width="30" height="10" fill="#FFDD00" />
      <rect y="10" width="30" height="5" fill="#034EA2" />
      <rect y="15" width="30" height="5" fill="#ED1C24" />
      <circle cx="15" cy="10" r="2.4" fill="#8C5A2B" />
    </>
  ),
  za: (
    <>
      <rect width="30" height="10" fill="#E03C31" />
      <rect y="10" width="30" height="10" fill="#001489" />
      <path d="M0 0l12 10L0 20" fill="none" stroke="#FFFFFF" strokeWidth="6.4" />
      <path d="M12 10h18" stroke="#FFFFFF" strokeWidth="6.4" />
      <path d="M0 0l12 10L0 20" fill="none" stroke="#007749" strokeWidth="4" />
      <path d="M12 10h18" stroke="#007749" strokeWidth="4" />
      <path d="M0 3.2L8.2 10 0 16.8z" fill="#FFB81C" />
      <path d="M0 5l6.1 5L0 15z" fill="#000000" />
    </>
  ),
  jm: (
    <>
      <rect width="30" height="20" fill="#009B3A" />
      <path d="M0 0l15 10L0 20zM30 0L15 10l15 10z" fill="#000000" />
      <path d="M0 0l30 20M30 0L0 20" stroke="#FED100" strokeWidth="2.6" />
    </>
  ),
  jp: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <circle cx="15" cy="10" r="5.6" fill="#BC002D" />
    </>
  ),
  gy: (
    <>
      <rect width="30" height="20" fill="#009E49" />
      <path d="M0 0l30 10L0 20z" fill="#FFFFFF" />
      <path d="M0 1.2l27 8.8L0 18.8z" fill="#FCD116" />
      <path d="M0 0l15 10L0 20z" fill="#000000" />
      <path d="M0 1.6l12.6 8.4L0 18.4z" fill="#CE1126" />
    </>
  ),
  mv: (
    <>
      <rect width="30" height="20" fill="#D21034" />
      <rect x="7.5" y="5" width="15" height="10" fill="#007E3A" />
      <circle cx="15.4" cy="10" r="3" fill="#FFFFFF" />
      <circle cx="16.4" cy="10" r="2.5" fill="#007E3A" />
    </>
  ),
  eg: (
    <>
      {h3('#CE1126', '#FFFFFF', '#000000')}
      <path d="M15 7.5l1.4 1.2v3.3h-2.8V8.7z" fill="#C09300" />
    </>
  ),
  in: (
    <>
      {h3('#FF9933', '#FFFFFF', '#138808')}
      <circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" strokeWidth="0.6" />
      <circle cx="15" cy="10" r="0.5" fill="#000080" />
    </>
  ),
  cn: (
    <>
      <rect width="30" height="20" fill="#EE1C25" />
      <polygon points={star(5, 5, 3)} fill="#FFFF00" />
      {[[10, 2], [12, 4], [12, 7], [10, 9]].map(([x, y]) => <polygon key={`${x}${y}`} points={star(x, y, 1)} fill="#FFFF00" />)}
    </>
  ),
  hk: (
    <>
      <rect width="30" height="20" fill="#DE2910" />
      {Array.from({ length: 5 }, (_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return <ellipse key={i} cx={15 + 2.6 * Math.cos(a)} cy={10 + 2.6 * Math.sin(a)} rx="1.4" ry="2.4" transform={`rotate(${(i * 72) + 15} ${15 + 2.6 * Math.cos(a)} ${10 + 2.6 * Math.sin(a)})`} fill="#FFFFFF" /> })}
    </>
  ),
  mo: (
    <>
      <rect width="30" height="20" fill="#00785E" />
      <path d="M11 12.5q4 1.6 8 0M15 7l1.6 4h-3.2z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="0.5" />
      {[[11, 4.6], [13, 3.6], [15, 3.2], [17, 3.6], [19, 4.6]].map(([x, y]) => <polygon key={`${x}`} points={star(x, y, 0.7)} fill="#FBD116" />)}
    </>
  ),
  mm: (
    <>
      {h3('#FECB00', '#34B233', '#EA2839')}
      <polygon points={star(15, 10.8, 5.6)} fill="#FFFFFF" />
    </>
  ),
  kr: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <circle cx="15" cy="10" r="4" fill="#0047A0" />
      <path d="M11 10a4 4 0 0 1 8 0 2 2 0 0 1-4 0 2 2 0 0 0-4 0z" fill="#CD2E3A" />
      {[[5.5, 4.5, 34], [24.5, 15.5, 34], [24.5, 4.5, -34], [5.5, 15.5, -34]].map(([x, y, r]) => (
        <g key={`${x}${y}`} transform={`rotate(${r} ${x} ${y})`} fill="#000000">
          <rect x={x - 2} y={y - 1.6} width="4" height="0.8" />
          <rect x={x - 2} y={y - 0.4} width="4" height="0.8" />
          <rect x={x - 2} y={y + 0.8} width="4" height="0.8" />
        </g>
      ))}
    </>
  ),
  tw: neutral,
  fk: neutral,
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
        {(MORE as Partial<Record<CountryId, React.ReactNode>>)[country] ?? (country === 'ru' ? (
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

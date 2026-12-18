import { KM_PER_METER, type VoyageClan } from '@/lib/voyage/rules'

// Настоящие кланы (17.12.2026) и их метры битвы по неделям 09.11 · 16.11 · 23.11 · 30.11 · 07.12 · 14.12 (идёт).
// «Месяц» демо — недели, которые заканчиваются в декабре (30.11, 07.12, 14.12); «всё время» — все шесть недель.
export const RAW: (Omit<VoyageClan, 'totalKm' | 'monthKm'> & { weeks: number[] })[] = [
  { id: 38, name: 'Рыбнадзор', city: 'batumi', trophies: 355, members: 4, frame: null, crest: { shape: 'pennant', symbol: 'lighthouse', primary: '#1F8A5B', secondary: '#FFFFFF' }, weeks: [440, 1200, 940, 800, 430, 220] },
  { id: 34, name: 'BFC', city: 'batumi', trophies: 260, members: 16, frame: 'frame_silver', crest: { shape: 'shield', symbol: 'pike', primary: '#1D6FC9', secondary: '#FFFFFF' }, weeks: [1050, 750, 1295, 430, 240, 160] },
  { id: 37, name: 'Рыбные - мафиози', city: 'batumi', trophies: 15, members: 1, frame: null, crest: { shape: 'round', symbol: 'carp', primary: '#E5322D', secondary: '#FFFFFF' }, weeks: [0, 0, 0, 0, 0, 0] },
  { id: 41, name: 'Кобулети', city: 'batumi', trophies: 0, members: 1, frame: null, crest: { shape: 'round', symbol: 'anchor', primary: '#2B2D33', secondary: '#E5322D' }, weeks: [0, 0, 0, 0, 0, 0] },
  { id: 42, name: 'Vikings', city: 'batumi', trophies: 0, members: 2, frame: null, crest: { shape: 'round', symbol: 'swirl', primary: '#E5322D', secondary: '#FFFFFF' }, weeks: [0, 0, 0, 0, 0, 0] },
  { id: 36, name: 'Fish-hook', city: 'moscow', trophies: 420, members: 5, frame: 'frame_silver', crest: { shape: 'hex', symbol: 'hook', primary: '#6B8E23', secondary: '#FC5200' }, weeks: [800, 920, 620, 600, 530, 0] },
  { id: 35, name: 'MFC', city: 'moscow', trophies: 140, members: 19, frame: 'frame_bronze', crest: { shape: 'shield', symbol: 'crossed_rods', primary: '#1D6FC9', secondary: '#FFFFFF' }, weeks: [250, 210, 435, 270, 280, 270] },
  { id: 39, name: '9-АЯ РОТА', city: 'moscow', trophies: 60, members: 2, frame: null, crest: { shape: 'shield', symbol: 'crossed_rods', primary: '#2B2D33', secondary: '#FC5200' }, weeks: [150, 40, 20, 160, 120, 0] },
  { id: 40, name: '292CREW', city: 'moscow', trophies: 10, members: 4, frame: null, crest: { shape: 'hex', symbol: 'lighthouse', primary: '#E5322D', secondary: '#FFFFFF' }, weeks: [20, 0, 0, 0, 0, 0] },
]

// Момент демо: «launch» — запуск: стартовые точки — метры этой недели (14.12, пн–чт 17.12; решение владельца 17.12), «week1» — через неделю (неделя 07.12 как первая),
// «now» — все шесть недель, «year» — как будто клан плывёт так же 52 недели (средняя неделя × 52, месяц × 4,3).
export type DemoSpan = 'launch' | 'week1' | 'now' | 'year'
export const SPAN_LABEL: Record<DemoSpan, { month: number; daysLeft: number }> = {
  launch: { month: 11, daysLeft: 11 },
  week1: { month: 0, daysLeft: 24 },
  now: { month: 11, daysLeft: 14 },
  year: { month: 11, daysLeft: 14 },
}
export function clans(mode: DemoSpan): VoyageClan[] {
  return RAW.map(({ weeks: meters, ...c }) => {
    // Метры недель → км пути.
    const weeks = meters.map((m) => m * KM_PER_METER)
    if (mode === 'launch') return { ...c, totalKm: weeks[5], monthKm: weeks[5] }
    if (mode === 'week1') return { ...c, totalKm: weeks[4], monthKm: weeks[4] }
    const total = weeks.reduce((s, w) => s + w, 0)
    const month = weeks[3] + weeks[4] + weeks[5]
    if (mode === 'now') return { ...c, totalKm: total, monthKm: month }
    const avg = total / weeks.length
    return { ...c, totalKm: Math.round(avg * 52), monthKm: Math.round(avg * 4.3) }
  })
}

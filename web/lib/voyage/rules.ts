// «Кругосветка» (черновик 17.12.2026): правила месяца — места в лиге, город месяца. Числа — предложение до решения
// владельца; в базе те же правила в _voyage_form_groups и _voyage_settle_month (supabase-drafts/voyage/01_voyage.sql).
// Лиги (решение 18.12.2026): лига клана по трофеям фиксируется 1-го числа месяца; лига, где меньше MIN_ALIVE живых
// кланов, на этот месяц объединяется с лигой ниже («Серебро + Бронза»), чтобы в каждой гонке было с кем бороться.
import type { CityId } from '@/lib/data/city'
import { LEAGUES, leagueFor, type League } from '@/lib/data/clanLevels'

export type VoyageClan = {
  id: number
  name: string
  city: CityId
  crest: unknown
  frame: string | null
  trophies: number
  members: number
  // Пройдено за всё время (км = метры битвы) и за этот месяц.
  totalKm: number
  monthKm: number
  // Из базы: лига на 1-е число месяца и её объединённая группа (ids лиг через запятую, сверху вниз), живой ли клан.
  // Нет — считаем здесь по текущим трофеям (демо).
  monthLeague?: string
  groupId?: string
  alive?: boolean
}

// Масштаб (решение 18.12.2026): 1 метр недельной битвы = 5 км пути (в базе — _voyage_clan_km).
export const KM_PER_METER = 5

// Трофеи клану за 1–3 место в лиге за месяц.
export const PLACE_TROPHIES = [60, 40, 20] as const
// Полный круг: трофеи клану (один раз за каждый круг).
export const LAP_TROPHIES = 500
// Новая страна в «паспорте» клана: трофеи (один раз на страну).
export const NEW_COUNTRY_TROPHIES = 5
// Лига с меньшим числом живых кланов (кто-то ловил за 30 дней) объединяется с лигой ниже.
export const MIN_ALIVE = 4

// Наград столько, сколько соперников: один клан с км за месяц — ни одной, два — одна, три — две, четыре и больше —
// три. Так награда всегда за победу над кем-то.
export function placesPaid(clansWithKm: number): number {
  return Math.max(0, Math.min(3, clansWithKm - 1))
}

// Гонка месяца: одна лига или несколько объединённых (сверху вниз).
export type LeagueGroup = { id: string; leagues: League[]; label: string; color: string }
export const groupOf = (id: string): LeagueGroup => {
  const leagues = id.split(',').map((x) => LEAGUES.find((l) => l.id === x)!).filter(Boolean)
  return { id, leagues, label: leagues.map((l) => l.label).join(' + '), color: leagues[0].color }
}

// Объединение: идём от высшей лиги к низшей, копим лиги, пока в группе меньше MIN_ALIVE живых; хвост, где живых
// не набралось, присоединяется к группе выше. Пустые лиги в группы не попадают.
export function formGroups(clans: { league: string; alive: boolean }[]): Map<string, string> {
  const groups: string[][] = []
  let cur: string[] = []
  let alive = 0
  for (const l of [...LEAGUES].reverse()) {
    const inL = clans.filter((c) => c.league === l.id)
    if (inL.length === 0) continue
    cur.push(l.id)
    alive += inL.filter((c) => c.alive).length
    if (alive >= MIN_ALIVE) {
      groups.push(cur)
      cur = []
      alive = 0
    }
  }
  if (cur.length) {
    if (groups.length) groups[groups.length - 1].push(...cur)
    else groups.push(cur)
  }
  const byLeague = new Map<string, string>()
  for (const g of groups) for (const l of g) byLeague.set(l, g.join(','))
  return byLeague
}

export type RankedClan = VoyageClan & { worldPlace: number; league: League; group: LeagueGroup; groupPlace: number; groupSize: number; prize: number }

export function rankClans(clans: VoyageClan[]): RankedClan[] {
  const sorted = [...clans].sort((a, b) => b.monthKm - a.monthKm || b.trophies - a.trophies || a.id - b.id)
  const leagueOf = (c: VoyageClan) => LEAGUES.find((l) => l.id === c.monthLeague) ?? leagueFor(c.trophies)
  const local = formGroups(sorted.map((c) => ({ league: leagueOf(c).id, alive: c.alive ?? true })))
  const gid = (c: VoyageClan) => c.groupId ?? local.get(leagueOf(c).id) ?? leagueOf(c).id
  const size = new Map<string, number>()
  const swam = new Map<string, number>()
  for (const c of sorted) {
    size.set(gid(c), (size.get(gid(c)) ?? 0) + 1)
    if (c.monthKm > 0) swam.set(gid(c), (swam.get(gid(c)) ?? 0) + 1)
  }
  const seen = new Map<string, number>()
  return sorted.map((c, i) => {
    const g = gid(c)
    const place = (seen.get(g) ?? 0) + 1
    seen.set(g, place)
    const paid = placesPaid(swam.get(g) ?? 0)
    return {
      ...c,
      worldPlace: i + 1,
      league: leagueOf(c),
      group: groupOf(g),
      groupPlace: place,
      groupSize: size.get(g) ?? 1,
      prize: c.monthKm > 0 && place <= paid ? PLACE_TROPHIES[place - 1] : 0,
    }
  })
}

// clans — все кланы города, moving — те, что в этом месяце уже прошли хоть 1 км.
export type CityRow = { city: CityId; km: number; clans: number; moving: number; place: number }
// Город месяца: сумма км всех кланов города за месяц. В таблице только города, где кто-то плыл.
export function rankCities(clans: VoyageClan[]): CityRow[] {
  const m = new Map<CityId, { km: number; clans: number; moving: number }>()
  for (const c of clans) {
    const r = m.get(c.city) ?? { km: 0, clans: 0, moving: 0 }
    r.km += c.monthKm
    r.clans += 1
    if (c.monthKm > 0) r.moving += 1
    m.set(c.city, r)
  }
  return [...m.entries()]
    .filter(([, r]) => r.km > 0)
    .sort((a, b) => b[1].km - a[1].km)
    .map(([city, r], i) => ({ city, ...r, place: i + 1 }))
}

export { LEAGUES }

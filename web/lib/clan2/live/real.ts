import type { RealClan } from '@/lib/clan2/demoStore'
import { RARE_COINS, weekStartOf } from '@/lib/clan2/rules'
import type { ClanDetail } from '@/lib/data/types'
import { createClient } from '@/lib/supabase/client'
import { CITIES } from '@/lib/data/city'

// What the clan's real catches say, read-only: this week's tallies for the weekly task, the records for the hall of
// fame (the biggest fish of every species among the members' catches, ever), and who fished lately.
// Two reads of `catches` for the clan's members and one of the species table; nothing is written.

type Row = { id?: number; user_id: string; species: string; length_cm: number | null; weight_kg: number | null; caught_at: string; territory_id: string; photo_url?: string | null }

const WEEK_MS = 7 * 24 * 60 * 60_000
// Has a member ever caught (asked only of members with no catch in the last 7 days).
const everCaught = new Map<string, boolean>()

export async function fetchRealClan(clan: ClanDetail, now: number): Promise<RealClan | null> {
  const ids = clan.members.map((m) => m.userId)
  if (ids.length === 0) return null
  const supabase = createClient()
  const weekStart = weekStartOf(now)
  // The members list says «улов N дн. назад» for the last 7 days, so read back to whichever is earlier: Monday or a week ago.
  const since = new Date(Math.min(weekStart, now - WEEK_MS)).toISOString()
  const [recent, top, species] = await Promise.all([
    supabase.from('catches').select('user_id,species,length_cm,weight_kg,caught_at,territory_id').in('user_id', ids).gte('caught_at', since).limit(2000),
    // The hall of fame counts only the clan's own city: catches on sectors of that city (sector ids start with its letter).
    supabase.from('catches').select('id,user_id,species,length_cm,weight_kg,caught_at,territory_id,photo_url').in('user_id', ids).like('territory_id', `${CITIES[clan.city].idPrefix}%`).order('length_cm', { ascending: false, nullsFirst: false }).order('weight_kg', { ascending: false, nullsFirst: false }).order('caught_at', { ascending: true }).limit(3000),
    supabase.from('species').select('key,coin_value'),
  ])
  if (recent.error || top.error) return null
  // The generated types do not list the species table's coin_value, though the column is there (confirm_catch reads it).
  const speciesRows = (species.data ?? []) as unknown as { key: string; coin_value: number | null }[]
  const coins = new Map<string, number>(speciesRows.map((s) => [s.key, s.coin_value ?? 0]))
  const lately = (recent.data ?? []) as Row[]
  const week = lately.filter((c) => new Date(c.caught_at).getTime() >= weekStart)
  const name = new Map(clan.members.map((m) => [m.userId, m.displayName]))
  const avatar = new Map(clan.members.map((m) => [m.userId, m.avatarUrl ?? null]))
  const seenSpecies = new Set<string>()
  const seenMembers = new Set<string>()
  const seenDays = new Set<string>()
  const seenSectors = new Set<string>()
  let rare = 0
  let maxCm = 0
  let lengthCm = 0
  const last = new Map<string, number>()
  const byMember: Record<string, number> = {}
  for (const c of week) {
    byMember[c.user_id] = (byMember[c.user_id] ?? 0) + 1
    seenSpecies.add(c.species)
    seenMembers.add(c.user_id)
    seenDays.add(new Date(c.caught_at).toDateString())
    seenSectors.add(c.territory_id)
    if ((coins.get(c.species) ?? 0) >= RARE_COINS) rare++
    maxCm = Math.max(maxCm, c.length_cm ?? 0)
    lengthCm += c.length_cm ?? 0
  }
  for (const c of lately) {
    const t = new Date(c.caught_at).getTime()
    if (t > (last.get(c.user_id) ?? 0)) last.set(c.user_id, t)
  }
  // Members with no catch in the last 7 days: has the member ever caught? One tiny read each (user_id index, at most a clan).
  // The answer is kept for the session: the list reloads every five minutes, and a member who catches shows up in `lately`.
  const quiet = ids.filter((id) => !last.has(id) && !everCaught.has(id))
  await Promise.all(quiet.map(async (id) => {
    const { data, error } = await supabase.from('catches').select('user_id').eq('user_id', id).lt('caught_at', since).limit(1)
    if (!error) everCaught.set(id, (data ?? []).length > 0)
  }))
  const lastCatchMin: Record<string, number | null> = {}
  for (const id of ids) {
    const t = last.get(id)
    // Older than a week the screens say only «больше недели назад», so the exact day is not read: 8 days stands for it.
    // Never caught: null, and the list shows nothing.
    lastCatchMin[id] = t ? Math.max(0, Math.round((now - t) / 60_000)) : everCaught.get(id) ? 8 * 24 * 60 : null
  }
  // Every species the clan has caught in its city: its longest fish (then the heaviest; a species caught only without
  // a size still shows, by its first catch). The first fish to reach a length holds the record over a later one of the same length.
  const best = new Map<string, RealClan['hall'][number]>()
  for (const c of (top.data ?? []) as Row[]) {
    if (best.has(c.species)) continue
    const kg = c.weight_kg != null ? Number(c.weight_kg) : null
    best.set(c.species, { species: c.species, member: name.get(c.user_id) ?? '', userId: c.user_id, cm: c.length_cm, kg, at: new Date(c.caught_at).getTime(), photo: c.photo_url ?? null, avatarUrl: avatar.get(c.user_id) ?? null, catchId: c.id })
  }
  return {
    catches: week.length,
    species: seenSpecies.size,
    rare,
    maxCm,
    lengthM: Math.round(lengthCm / 10) / 10,
    members: seenMembers.size,
    days: seenDays.size,
    sectors: seenSectors.size,
    lastCatchMin,
    byMember,
    hall: [...best.values()],
  }
}

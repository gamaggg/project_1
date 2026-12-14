import { fallHq, serverOn } from '@/lib/clan2/demoStore'
import { DEFAULT_SETTINGS, HOURS, makeQuest, monthKeyOf, pickQuestKind, weekEndOf, weekKeyOf } from '@/lib/clan2/rules'
import type { ClanRole, DemoMember, DemoState, MapSector } from '@/lib/clan2/types'
import { resolveCrest } from '@/lib/data/clanCrests'
import type { ClanDetail, Territory } from '@/lib/data/types'

// The demo state of the clan the player really belongs to: its name, crest, level, members and sectors
// are the real ones (read, never written); everything new — the treasury, the HQ, the buildings — starts
// fresh and lives in this browser only.

export type LiveInput = {
  clan: ClanDetail
  userId: string
  coins: number
  isSuperAdmin: boolean
  territories: Territory[]
}

// v6 (08.11.2026): the treasury starts empty, the shop, the month's deposits; the tour not yet seen.
export const liveKey = (userId: string, clanId: number) => `range:clan2-live:v6:${userId}:${clanId}`

export const hueOf = (id: string) => {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360
  return h
}

const isHot = (t: Territory, now: number) => !!t.hotUntil && new Date(t.hotUntil).getTime() > now

export function liveSectors(clanId: number, territories: Territory[], now: number): MapSector[] {
  return territories
    .filter((t) => t.ownerClanId === clanId && t.status !== 'free')
    .map((t) => ({
      id: t.id,
      q: 0,
      r: 0,
      owner: 'mine' as const,
      defense: t.defense,
      shield: !!t.shieldUntil && new Date(t.shieldUntil).getTime() > now,
      hot: isHot(t, now),
      shared: 1 + t.coHolders.length,
      skin: null,
      hq: null,
    }))
}

export function liveMembers(clan: ClanDetail, viewAs: ClanRole | null, userId: string): DemoMember[] {
  return clan.members.map((m) => ({
    id: m.userId,
    name: m.displayName,
    role: m.userId === userId && viewAs ? viewAs : m.role,
    hue: hueOf(m.userId),
    avatarUrl: m.avatarUrl ?? null,
    weekDeposit: 0,
    weekMeters: m.weekCatches * 10,
    lastCatchMin: m.weekCatches > 0 ? 180 : null,
    online: false,
  }))
}

export function buildLiveState(input: LiveInput, now: number = Date.now()): DemoState {
  const { clan, userId, coins, isSuperAdmin, territories } = input
  const realRole: ClanRole = clan.myRole ?? 'member'
  const members = liveMembers(clan, null, userId)
  const active = members.filter((m) => m.lastCatchMin !== null).length
  return {
    live: { clanId: clan.id, userId, realRole, viewAs: null, isSuperAdmin },
    clockOffsetMs: 0,
    persona: realRole === 'leader' || realRole === 'co_leader' ? 'leader' : 'member',
    myId: userId,
    wallet: coins,
    clan: {
      name: clan.name,
      city: clan.city,
      motto: clan.motto ?? '',
      crest: resolveCrest(clan.crest),
      background: clan.background,
      level: clan.level,
      xp: clan.xp,
      trophies: clan.trophies,
    },
    members,
    // The treasury starts empty, as it will for every clan when the update ships.
    treasury: { balance: 0, taxRate: 0, entries: [], goalId: null },
    buff: { phase: 'idle', startsAt: null, endsAt: null, cooldownUntil: null, rsvp: [], startedBy: null, lastBonus: 0 },
    hq: { sectorId: null, placedAt: null, lastMoveAt: null, siege: null, defenseAt: null, ruins: null },
    alerts: [],
    quest: makeQuest(pickQuestKind(clan.id, weekKeyOf(now)), active, members.length, 0, weekEndOf(now)),
    projects: { dock: 0, beacon: 0, fort: 0, board: 0, storage: 0, market: 0 },
    build: null,
    owned: [],
    equippedSkin: null,
    equipped: { boat: null, frame: null },
    deposits: { month: monthKeyOf(now), byMember: {} },
    hall: [],
    recruit: [],
    sectors: liveSectors(clan.id, territories, now),
    settings: { ...DEFAULT_SETTINGS },
    toursSeen: { player: false, admin: true },
    questSeen: [],
    lastRentAt: now - 6 * HOURS,
    nudgedAt: {},
    seq: 100,
  }
}

// Brings the real parts of a saved state up to date (the clan may have lost or won sectors, changed members).
export function syncLiveState(d: DemoState, input: LiveInput, now: number = Date.now()) {
  const { clan, userId, territories } = input
  const fresh = liveSectors(clan.id, territories, now)
  const old = new Map(d.sectors.map((x) => [x.id, x]))
  // With the server keeping the clan, the HQ mark comes from its answer (d.hq) and the defence is the real one.
  const server = serverOn()
  d.sectors = fresh.map((f) => {
    const o = old.get(f.id)
    if (server) return { ...f, skin: o?.skin ?? null, hq: f.id === d.hq.sectorId ? ('mine' as const) : null }
    if (!o) return f
    // The local game owns the headquarters sector's defence (the real one keeps its own count).
    return { ...f, skin: o.skin, hq: o.hq, defense: o.hq ? o.defense : f.defense }
  })
  // A sector the clan held and the real game took away: with the HQ on it, the headquarters has fallen.
  // Only while no server keeps the clan (the browser-only preview): the server decides sieges and falls itself, and
  // while the player switches clans the sectors here are for a moment another city's, so the HQ's sector «went
  // missing» and a fallen HQ flashed over the screen until the next read (26.11.2026).
  if (!serverOn() && d.hq.sectorId && !d.sectors.some((x) => x.id === d.hq.sectorId)) {
    const t = territories.find((x) => x.id === d.hq.sectorId)
    fallHq(d, t?.ownerClanName ?? t?.ownerDisplayName ?? '?', now + (d.clockOffsetMs ?? 0))
  }
  d.clan.level = Math.max(d.clan.level, clan.level)
  d.clan.name = clan.name
  d.clan.city = clan.city
  d.clan.crest = resolveCrest(clan.crest)
  // The background chosen in the clan editor (the «Зал славы» card wears it):
  // without this the card kept the one the clan had when the state was first built.
  d.clan.background = clan.background
  // The motto from the clan editor, the same way (it too stayed as it was when the state was first built).
  d.clan.motto = clan.motto ?? ''
  d.clan.trophies = clan.trophies
  d.members = liveMembers(clan, d.live?.viewAs ?? null, userId)
  if (d.live) d.live.realRole = clan.myRole ?? d.live.realRole
}

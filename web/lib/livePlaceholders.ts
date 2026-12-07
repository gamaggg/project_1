import type { SocialPost } from '@/lib/socialBot'
import type { createAdminClient } from '@/lib/supabase/admin'

// Live numbers in post texts. A text may hold placeholders in curly braces; the tick fills them from the database
// when the preview is made (an hour before the post, at 10:00 for the day's posts, or at captions._preview_at),
// so the text the owner approves is the text that is published.
//   {catches_total} all catches · {catches_7d} catches in the last 7 days · {players} all players
//   {new_players_7d} new players in the last 7 days · {clans} clans · {to_2000} how many catches are left to 2000
//   {species} kinds of fish caught · {sectors} sectors held by a player · {likes} likes on catches (07.12.2026)
// Media urls may hold the same placeholders (plain digits there): a card drawn by the site, e.g.
// /api/social-card/year-2026?players={players}&…, gets frozen at the numbers the owner sees in the preview.
// Plan: docs/10 Продукт/Продвижение в соцсетях.md

type Admin = ReturnType<typeof createAdminClient>

const NAMES = ['catches_total', 'catches_7d', 'players', 'new_players_7d', 'clans', 'to_2000', 'species', 'sectors', 'likes'] as const
type Name = (typeof NAMES)[number]
const RE = new RegExp(`\\{(${NAMES.join('|')})\\}`, 'g')

export function hasLivePlaceholders(text: string): boolean {
  RE.lastIndex = 0
  return RE.test(text)
}

// 1821 -> «1 821» (a thin non-breaking space keeps the number in one piece)
export const fmtNumber = (n: number) => n.toLocaleString('ru-RU').replace(/\s/g, ' ')

// Tables missing from the generated types (clans, catch_likes): read through a plain client.
type Plain = {
  from: (t: string) => {
    select: (
      c: string,
      o?: object,
    ) => PromiseLike<{ count: number | null }> & {
      not: (c: string, op: string, v: null) => PromiseLike<{ count: number | null }>
      range: (a: number, b: number) => PromiseLike<{ data: { species: string }[] | null }>
    }
  }
}

async function speciesCount(admin: Admin): Promise<number> {
  const seen = new Set<string>()
  for (let from = 0; ; from += 1000) {
    const { data } = await (admin as unknown as Plain)
      .from('catches')
      .select('species')
      .range(from, from + 999)
    // shchuka and shchuka_msk are one fish in two city lists: count it once (46 → 42 on 07.12.2026)
    for (const r of data ?? []) seen.add(r.species.replace(/_msk$/, ''))
    if (!data || data.length < 1000) break
  }
  return seen.size
}

export async function liveCounts(admin: Admin): Promise<Record<Name, number>> {
  const week = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0
  const plain = admin as unknown as Plain
  const [catchesTotal, catches7d, players, newPlayers7d, clans, species, sectors, likes] = await Promise.all([
    count(admin.from('catches').select('id', { count: 'exact', head: true })),
    count(admin.from('catches').select('id', { count: 'exact', head: true }).gte('caught_at', week)),
    count(admin.from('profiles').select('id', { count: 'exact', head: true })),
    count(admin.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', week)),
    count(plain.from('clans').select('id', { count: 'exact', head: true })),
    speciesCount(admin),
    count(plain.from('territories').select('id', { count: 'exact', head: true }).not('owner_id', 'is', null)),
    count(plain.from('catch_likes').select('catch_id', { count: 'exact', head: true })),
  ])
  return {
    catches_total: catchesTotal,
    catches_7d: catches7d,
    players,
    new_players_7d: newPlayers7d,
    clans,
    to_2000: Math.max(0, 2000 - catchesTotal),
    species,
    sectors,
    likes,
  }
}

export async function liveValues(admin: Admin): Promise<Record<string, string>> {
  const n = await liveCounts(admin)
  return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, fmtNumber(v)]))
}

function fill(text: string, values: Record<string, string>): string {
  return text.replace(RE, (_, name: string) => values[name] ?? '')
}

// Fills the placeholders of a post (body, every text and media urls), saves the result and returns the filled post.
export async function fillLive(admin: Admin, p: SocialPost): Promise<SocialPost> {
  const texts = [
    p.body,
    ...Object.entries(p.captions)
      .filter(([k]) => !k.startsWith('_'))
      .map(([, v]) => v),
  ]
  const inText = texts.some((t) => typeof t === 'string' && hasLivePlaceholders(t))
  const inMedia = p.media.some((m) => hasLivePlaceholders(m.url))
  if (!inText && !inMedia) return p
  const counts = await liveCounts(admin)
  const values = Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, fmtNumber(v)]))
  const digits = Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, String(v)]))
  const captions = Object.fromEntries(Object.entries(p.captions).map(([k, v]) => [k, k.startsWith('_') || typeof v !== 'string' ? v : fill(v, values)]))
  const media = p.media.map((m) => ({ ...m, url: fill(m.url, digits) }))
  const next = { ...p, body: fill(p.body, values), captions, media }
  await admin.from('social_posts').update({ body: next.body, captions, media, updated_at: new Date().toISOString() }).eq('id', p.id)
  return next
}

import type { createAdminClient } from '@/lib/supabase/admin'
import { ensureThreadsToken, threadsToken } from '@/lib/threadsPublish'
import { tg } from '@/lib/socialBot'

// Social numbers for the Monday report (lib/weeklyReport.ts): followers now and since last week, and for the posts that went out
// that week the likes, comments, reposts and views each network gives, plus openings of ?from= links
// (app_events 'visit_source') and sign-ups by them (table signup_sources).
// Ids of published posts are in social_posts.captions._<platform>_id (written by the tick). Tokens are Vercel's (same as publishing).
// A network whose token lacks the stats permission gives a short «нет доступа» line instead, the rest of the report still goes.
// Telegram's Bot API has no view counts: only subscribers. Plan: docs/10 Продукт/Продвижение в соцсетях.md

type Admin = ReturnType<typeof createAdminClient>
const FB = 'https://graph.facebook.com/v21.0'
const TH = 'https://graph.threads.net/v1.0'
const FB_PAGE = () => process.env.FACEBOOK_PAGE_ID || '1392195013986425'
const IG_USER = () => process.env.INSTAGRAM_USER_ID || '17841458283057334'
const SNAPSHOT = 'social-followers' // social_requests row: token = JSON of the last counts, to show the change since last week

type Numbers = { likes: number; comments: number; reposts: number; views: number | null }
export type NetStats = {
  followers: number | null
  posts: number
  sum: Numbers
  top: { link: string | null; body: string; score: number; n: Numbers } | null
  error: string | null
}

async function get<T>(base: string, path: string, params: Record<string, string>, token: string): Promise<T> {
  const url = new URL(`${base}${path}`)
  for (const [k, v] of Object.entries({ ...params, access_token: token })) url.searchParams.set(k, v)
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) })
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } }
  if (!res.ok || json.error) throw new Error(json.error?.message ?? `HTTP ${res.status}`)
  return json
}

// Insights answer: [{ name, values: [{ value }] }] or [{ name, total_value: { value } }].
type Insight = { data?: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] }
const metric = (r: Insight, name: string): number | null => {
  const m = r.data?.find((d) => d.name === name)
  if (!m) return null
  return m.total_value?.value ?? m.values?.[0]?.value ?? null
}
// Tries metric sets one after another (Meta renames metrics between versions); null when none is allowed, and the
// last refusal goes to `notes` so the report says why views are missing instead of silently dropping them.
async function insights(base: string, path: string, sets: string[], token: string, notes?: string[]): Promise<Insight | null> {
  let last: unknown = null
  for (const s of sets) {
    try {
      return await get<Insight>(base, path, { metric: s }, token)
    } catch (e) {
      last = e
    }
  }
  if (last && notes) notes.push(`просмотры: ${short(last)}`)
  return null
}
// Meta's «requires the 'x' permission» → «нет права x»; the rest cut short.
const short = (e: unknown) => {
  const m = String(e instanceof Error ? e.message : e)
  const perm = m.match(/requires? (?:the )?'([a-z_]+)' permission/i)?.[1] ?? m.match(/\(#10\)[^']*'([a-z_]+)'/)?.[1]
  return perm ? `нет права ${perm}` : m.slice(0, 120)
}

const zero = (): Numbers => ({ likes: 0, comments: 0, reposts: 0, views: null })
const score = (n: Numbers) => n.likes + 2 * n.comments + 3 * n.reposts

async function collect(
  ids: { id: string; link: string | null; body: string }[],
  one: (id: string, notes: string[]) => Promise<Numbers>,
  followers: () => Promise<number | null>,
): Promise<NetStats> {
  const out: NetStats = { followers: null, posts: ids.length, sum: zero(), top: null, error: null }
  const notes: string[] = [] // a part that could not be read (no permission) while the rest still counts
  try {
    out.followers = await followers()
  } catch (e) {
    out.error = short(e)
  }
  for (const p of ids) {
    try {
      const n = await one(p.id, notes)
      out.sum.likes += n.likes
      out.sum.comments += n.comments
      out.sum.reposts += n.reposts
      if (n.views !== null) out.sum.views = (out.sum.views ?? 0) + n.views
      if (!out.top || score(n) > out.top.score) out.top = { link: p.link, body: p.body, score: score(n), n }
    } catch (e) {
      out.error ??= short(e)
    }
  }
  if (!out.error && notes.length) out.error = notes[0]
  return out
}

async function facebook(ids: { id: string; link: string | null; body: string }[]): Promise<NetStats> {
  const sys = process.env.FACEBOOK_ACCESS_TOKEN
  if (!sys) return { followers: null, posts: ids.length, sum: zero(), top: null, error: 'не подключён' }
  const page = await get<{ access_token?: string }>(FB, `/${FB_PAGE()}`, { fields: 'access_token' }, sys)
  const token = page.access_token ?? sys
  return collect(
    ids,
    async (id, notes) => {
      // Comments need pages_read_user_content (07.12.2026 the token had no such right): read apart, so likes and shares
      // still count without it.
      const r = await get<{ reactions?: { summary?: { total_count: number } }; shares?: { count: number } }>(
        FB,
        `/${id}`,
        { fields: 'reactions.summary(total_count).limit(0),shares' },
        token,
      )
      let comments = 0
      try {
        const c = await get<{ comments?: { summary?: { total_count: number } } }>(FB, `/${id}`, { fields: 'comments.summary(total_count).limit(0)' }, token)
        comments = c.comments?.summary?.total_count ?? 0
      } catch (e) {
        notes.push(`комментарии: ${short(e)}`)
      }
      const ins = await insights(FB, `/${id}/insights`, ['post_impressions_unique', 'post_impressions'], token, notes)
      return {
        likes: r.reactions?.summary?.total_count ?? 0,
        comments,
        reposts: r.shares?.count ?? 0,
        views: ins ? (metric(ins, 'post_impressions_unique') ?? metric(ins, 'post_impressions')) : null,
      }
    },
    async () => {
      const r = await get<{ followers_count?: number; fan_count?: number }>(FB, `/${FB_PAGE()}`, { fields: 'followers_count,fan_count' }, token)
      return r.followers_count ?? r.fan_count ?? null
    },
  )
}

async function instagram(ids: { id: string; link: string | null; body: string }[]): Promise<NetStats> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN
  if (!token) return { followers: null, posts: ids.length, sum: zero(), top: null, error: 'не подключён' }
  return collect(
    ids,
    async (id, notes) => {
      const r = await get<{ like_count?: number; comments_count?: number }>(FB, `/${id}`, { fields: 'like_count,comments_count' }, token)
      const ins = await insights(FB, `/${id}/insights`, ['views,shares,reach', 'reach,shares', 'reach'], token, notes)
      return {
        likes: r.like_count ?? 0,
        comments: r.comments_count ?? 0,
        reposts: ins ? (metric(ins, 'shares') ?? 0) : 0,
        views: ins ? (metric(ins, 'views') ?? metric(ins, 'reach')) : null,
      }
    },
    async () => (await get<{ followers_count?: number }>(FB, `/${IG_USER()}`, { fields: 'followers_count' }, token)).followers_count ?? null,
  )
}

async function threads(admin: Admin, ids: { id: string; link: string | null; body: string }[]): Promise<NetStats> {
  await ensureThreadsToken(admin).catch(() => null)
  const token = threadsToken()
  if (!token) return { followers: null, posts: ids.length, sum: zero(), top: null, error: 'не подключён' }
  return collect(
    ids,
    async (id) => {
      const r = await get<Insight>(TH, `/${id}/insights`, { metric: 'views,likes,replies,reposts,quotes,shares' }, token)
      return {
        likes: metric(r, 'likes') ?? 0,
        comments: metric(r, 'replies') ?? 0,
        reposts: (metric(r, 'reposts') ?? 0) + (metric(r, 'quotes') ?? 0) + (metric(r, 'shares') ?? 0),
        views: metric(r, 'views'),
      }
    },
    async () => metric(await get<Insight>(TH, '/me/threads_insights', { metric: 'followers_count' }, token), 'followers_count'),
  )
}

async function telegram(posts: number): Promise<NetStats> {
  const out: NetStats = { followers: null, posts, sum: zero(), top: null, error: null }
  try {
    out.followers = await tg<number>('getChatMemberCount', { chat_id: process.env.TELEGRAM_CHANNEL || '@catchrange' })
  } catch (e) {
    out.error = short(e)
  }
  return out
}

// visits: openings of catchrange.com/?from=<label> (app_events 'visit_source', FishZoneApp), by network: «instagram_bio» counts as Instagram.
export type SocialWeek = {
  nets: Record<string, NetStats>
  before: Record<string, number>
  signups: Record<string, number>
  visits: Record<string, { opens: number; people: number }>
}

// Collects everything for the week [from, to) and saves today's follower counts for next Monday.
export async function socialWeek(admin: Admin, from: number, to: number): Promise<SocialWeek> {
  const { data } = await admin
    .from('social_posts')
    .select('platforms,body,captions,published_at')
    .eq('status', 'published')
    .gte('published_at', new Date(from).toISOString())
    .lt('published_at', new Date(to).toISOString())
  const of = (pl: string) =>
    (data ?? [])
      .filter((p) => (p.platforms as string[]).includes(pl))
      .map((p) => {
        const c = (p.captions ?? {}) as Record<string, unknown>
        return {
          id: String(c[`_${pl}_id`] ?? ''),
          link: typeof c[`_${pl}_link`] === 'string' ? (c[`_${pl}_link`] as string) : null,
          body: String(p.body ?? ''),
        }
      })
      .filter((p) => p.id)
  const tgPosts = (data ?? []).filter((p) => (p.platforms as string[]).includes('telegram')).length
  const [ig, fb, th, tgs] = await Promise.all([
    instagram(of('instagram')).catch((e) => fail(e)),
    facebook(of('facebook')).catch((e) => fail(e)),
    threads(admin, of('threads')).catch((e) => fail(e)),
    telegram(tgPosts),
  ])
  const nets: Record<string, NetStats> = { instagram: ig, facebook: fb, threads: th, telegram: tgs }

  const { data: snap } = await admin.from('social_requests').select('token').eq('name', SNAPSHOT).maybeSingle()
  let before: Record<string, number> = {}
  let savedAt = 0
  try {
    const j = JSON.parse(snap?.token ?? '{}')
    before = j.counts ?? {}
    savedAt = Date.parse(j.at ?? '') || 0
  } catch {}
  // Saved at most once in 6 days (the Monday report), so a /report in the middle of the week does not move the baseline.
  if (Date.now() - savedAt > 6 * 86_400_000) {
    const counts = Object.fromEntries(Object.entries(nets).flatMap(([k, v]) => (v.followers === null ? [] : [[k, v.followers]])))
    await admin.from('social_requests').upsert({
      name: SNAPSHOT,
      token: JSON.stringify({ at: new Date().toISOString(), counts: { ...before, ...counts } }),
      expires_at: '2100-01-01T00:00:00Z',
      updated_at: new Date().toISOString(),
    })
  }

  // Sign-ups that came by a link with ?from=… (only the first label of a new account is kept).
  // signup_sources is not in the generated types (supabase-drafts/signup-source-23-11): read untyped.
  const untyped = admin as unknown as { from(t: string): Query }
  const { data: src } = await untyped
    .from('signup_sources')
    .select('source')
    .gte('created_at', new Date(from).toISOString())
    .lt('created_at', new Date(to).toISOString())
  const signups: Record<string, number> = {}
  for (const r of (src ?? []) as unknown as { source: string }[]) {
    const net = network(r.source) ?? r.source
    signups[net] = (signups[net] ?? 0) + 1
  }

  const { data: ev } = await untyped
    .from('app_events')
    .select('props,device_id')
    .eq('name', 'visit_source')
    .gte('created_at', new Date(from).toISOString())
    .lt('created_at', new Date(to).toISOString())
    .limit(10000)
  const people: Record<string, Set<string>> = {}
  const visits: SocialWeek['visits'] = {}
  for (const r of (ev ?? []) as unknown as { props: { from?: string } | null; device_id: string | null }[]) {
    const net = network(r.props?.from ?? '')
    if (!net) continue
    const v = (visits[net] ??= { opens: 0, people: 0 })
    v.opens++
    ;(people[net] ??= new Set()).add(r.device_id ?? String(v.opens))
    v.people = people[net].size
  }
  return { nets, before, signups, visits }
}
// Tables missing from the generated types (signup_sources, app_events' columns): read untyped.
type Query = {
  select(c: string): Query
  eq(c: string, v: string): Query
  gte(c: string, v: string): Query
  lt(c: string, v: string): Query
  limit(n: number): Query
} & PromiseLike<{
  data: unknown[] | null
}>
const fail = (e: unknown): NetStats => ({ followers: null, posts: 0, sum: zero(), top: null, error: short(e) })

// «instagram_bio», «threads_post»… → the network; null for a label that is not one.
const network = (label: string) => label.toLowerCase().match(/^(instagram|facebook|threads|telegram|tiktok|youtube)/)?.[1] ?? null

const LABEL: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  threads: 'Threads',
  telegram: 'Telegram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
}
const n0 = (n: number) => n.toLocaleString('ru-RU').replace(/ /g, ' ')
const delta = (now: number | null, was: number | undefined) =>
  now === null || was === undefined || now === was ? '' : ` (${now > was ? '+' : '−'}${n0(Math.abs(now - was))})`

// The «Соцсети» block of the Monday report.
export function socialWeekText(w: SocialWeek): string {
  const lines: string[] = ['📣 Соцсети за неделю']
  let best: { net: string; top: NonNullable<NetStats['top']> } | null = null
  for (const [k, s] of Object.entries(w.nets)) {
    const parts: string[] = []
    if (s.followers !== null) parts.push(`👥 ${n0(s.followers)}${delta(s.followers, w.before[k])}`)
    if (k !== 'telegram' && s.posts) {
      parts.push(`❤️ ${n0(s.sum.likes)}`, `💬 ${n0(s.sum.comments)}`, `🔁 ${n0(s.sum.reposts)}`)
      if (s.sum.views !== null) parts.push(`👁 ${n0(s.sum.views)}`)
    }
    const posts = s.posts ? ` · постов ${s.posts}` : ''
    lines.push(`${LABEL[k] ?? k}: ${parts.join(' · ') || '—'}${posts}${s.error ? `\n   ⚠️ ${s.error}` : ''}`)
    if (s.top && s.top.score > 0 && (!best || s.top.score > best.top.score)) best = { net: k, top: s.top }
  }
  lines.push('', '🔗 Переходы по ссылкам catchrange.com/?from=…')
  const vs = Object.entries(w.visits).sort((a, b) => b[1].opens - a[1].opens)
  lines.push(vs.length ? vs.map(([s, v]) => `${LABEL[s] ?? s}: ${v.opens} (людей ${v.people})`).join('\n') : 'за неделю ни одного')
  const su = Object.entries(w.signups).sort((a, b) => b[1] - a[1])
  lines.push(`Из них зарегистрировались: ${su.length ? su.map(([s, c]) => `${LABEL[s] ?? s} ${c}`).join(' · ') : '0'}`)
  if (best) {
    const t = best.top
    const text = t.body.replace(/\s+/g, ' ').slice(0, 60)
    lines.push(
      '',
      `🏆 Лучший пост: ${LABEL[best.net]} «${text}${t.body.length > 60 ? '…' : ''}» — ❤️ ${t.n.likes} · 💬 ${t.n.comments} · 🔁 ${t.n.reposts}${t.link ? `\n${t.link}` : ''}`,
    )
  }
  return lines.join('\n')
}

import type { SocialPost } from '@/lib/socialBot'
import type { createAdminClient } from '@/lib/supabase/admin'

// Publishing to Threads (the owner's personal account) through the official
// Threads API. The token is a long-lived user token made in the Meta app's
// «Генератор маркеров» and entered by the owner in Vercel as THREADS_ACCESS_TOKEN.
// It lives 60 days: once an hour the bot's tick (see ensureThreadsToken) renews it
// and keeps the fresh one in the table social_tokens, which wins over the Vercel one.
// Plan: docs/10 Продукт/Продвижение в соцсетях.md

const API = 'https://graph.threads.net/v1.0'
const TEXT_LIMIT = 500

// The token in use: the one from the database (loaded by loadThreadsToken), else Vercel's.
let dbToken: string | null = null
const token = () => dbToken ?? process.env.THREADS_ACCESS_TOKEN ?? ''
// For the weekly stats (lib/socialStats.ts): the same token.
export const threadsToken = token

export function threadsConfigured(): boolean {
  return !!token()
}

async function call<T>(path: string, params: Record<string, string>, method: 'GET' | 'POST' = 'POST'): Promise<T> {
  const url = new URL(`${API}${path}`)
  const body = new URLSearchParams({ ...params, access_token: token() })
  if (method === 'GET') body.forEach((v, k) => url.searchParams.set(k, v))
  // A dropped connection says which step it was (the bare «fetch failed» did not).
  const res = await fetch(url, {
    method,
    headers: method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : undefined,
    body: method === 'POST' ? body : undefined,
    signal: AbortSignal.timeout(30_000),
  }).catch((e) => {
    throw new Error(`threads ${path}: нет связи (${e instanceof Error ? e.message : e})`)
  })
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } }
  if (!res.ok || json.error) throw new Error(`threads ${path}: ${json.error?.message ?? `HTTP ${res.status}`}`)
  return json
}

// The text for Threads: its own caption if the post has one, else the common text.
export function threadsText(p: SocialPost): string {
  const own = p.captions.threads
  const text = (typeof own === 'string' && own.trim() ? own : p.body).trim()
  return text.length > TEXT_LIMIT ? text.slice(0, TEXT_LIMIT - 1) + '…' : text
}

// A video container takes time to process; publishing before FINISHED fails.
async function waitFinished(id: string) {
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, i === 0 ? 2000 : 5000))
    const s = await call<{ status?: string; error_message?: string }>(`/${id}`, { fields: 'status,error_message' }, 'GET').catch(() => ({}) as { status?: string; error_message?: string })
    if (s.status === 'FINISHED') return
    if (s.status === 'ERROR' || s.status === 'EXPIRED') throw new Error(`threads media ${s.status}: ${s.error_message ?? ''}`)
  }
  throw new Error('threads media: processing timed out')
}

// Publishes a text post, or a post with one photo or one video. Returns the link.
export async function publishToThreads(p: SocialPost): Promise<{ id: string; link: string | null }> {
  const text = threadsText(p)
  const media = p.media[0]
  const params: Record<string, string> = { text }
  if (!media) params.media_type = 'TEXT'
  else if (media.type === 'photo') Object.assign(params, { media_type: 'IMAGE', image_url: media.url })
  else Object.assign(params, { media_type: 'VIDEO', video_url: media.url })

  const container = await call<{ id: string }>('/me/threads', params)
  // Every container (text and photo too) needs a moment before it can be published: right away Threads answers
  // «The requested resource does not exist» (#134, 09.12.2026). Wait for FINISHED, then retry the publish a few times.
  await waitFinished(container.id)
  let published: { id: string } | null = null
  for (let i = 0; i < 4 && !published; i++) {
    try {
      published = await call<{ id: string }>('/me/threads_publish', { creation_id: container.id })
    } catch (e) {
      if (i === 3 || !/does not exist|not available|not ready/i.test(String(e))) throw e
      await new Promise((r) => setTimeout(r, 5000))
    }
  }
  if (!published) throw new Error('threads: publish failed')
  const info = await call<{ permalink?: string }>(`/${published.id}`, { fields: 'permalink' }, 'GET').catch(() => ({ permalink: undefined }))
  return { id: published.id, link: info.permalink ?? null }
}

// A fresh 60-day token from the current one (allowed after the token is 24 h old).
async function refreshThreadsToken(current: string): Promise<{ expiresInDays: number; token: string }> {
  const url = new URL('https://graph.threads.net/refresh_access_token')
  url.searchParams.set('grant_type', 'th_refresh_token')
  url.searchParams.set('access_token', current)
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: { message?: string } }
  if (!res.ok || !json.access_token) throw new Error(`threads refresh: ${json.error?.message ?? `HTTP ${res.status}`}`)
  return { token: json.access_token, expiresInDays: Math.round((json.expires_in ?? 0) / 86400) }
}

type Admin = ReturnType<typeof createAdminClient>
const RENEW_WHEN_DAYS_LEFT = 30

// Called at the start of every tick: puts the saved token in use, and when it is
// missing (first run, the Vercel one) or has less than 30 days left, renews it and
// saves the new one. Returns a line about what happened, or null when nothing was due.
export async function ensureThreadsToken(admin: Admin): Promise<string | null> {
  const { data: row } = await admin.from('social_tokens').select('token, expires_at, refreshed_at').eq('name', 'threads').maybeSingle()
  if (row?.token) dbToken = row.token
  if (!token()) return null
  const daysLeft = row ? (new Date(row.expires_at).getTime() - Date.now()) / 86_400_000 : null
  const fresh = row ? Date.now() - new Date(row.refreshed_at).getTime() < 86_400_000 : false
  if (fresh || (daysLeft !== null && daysLeft > RENEW_WHEN_DAYS_LEFT)) return null
  const next = await refreshThreadsToken(token())
  const { error } = await admin
    .from('social_tokens')
    .upsert({
      name: 'threads',
      token: next.token,
      expires_at: new Date(Date.now() + next.expiresInDays * 86_400_000).toISOString(),
      refreshed_at: new Date().toISOString(),
    })
  if (error) throw new Error(`threads token save: ${error.message}`)
  dbToken = next.token
  return `Токен Threads обновлён, действует ещё ${next.expiresInDays} дн.`
}

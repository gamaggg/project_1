import { PLATFORM_LABELS_FALLBACK } from '@/lib/weeklyReportLabels'
import { tg } from '@/lib/socialBot'
import { socialWeek, socialWeekText } from '@/lib/socialStats'
import type { createAdminClient } from '@/lib/supabase/admin'

// Monday report for the owner: how many posts went out and how many did not, per channel, a few numbers of the game,
// and the social numbers (followers, likes, comments, reposts, views, sign-ups by link: lib/socialStats.ts).
// The week is Monday 00:00 to Sunday 24:00 Batumi time (UTC+4). Posts planned before 28.11.2026 are not counted (test period).
// Plan: docs/10 Продукт/Продвижение в соцсетях.md

type Admin = ReturnType<typeof createAdminClient>
const TZ_MS = 4 * 3_600_000
const START = Date.parse('2026-11-28T00:00:00+04:00')

// Start (UTC ms) of the Batumi week that ended before `now`.
export function previousWeek(now = Date.now()): { from: number; to: number } {
  const local = new Date(now + TZ_MS)
  const dow = (local.getUTCDay() + 6) % 7 // Monday = 0
  const thisMonday = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - dow) - TZ_MS
  return { from: thisMonday - 7 * 86_400_000, to: thisMonday }
}

const day = (ms: number) => new Date(ms + TZ_MS).toISOString().slice(8, 10) + '.' + new Date(ms + TZ_MS).toISOString().slice(5, 7)

export async function weeklyReportText(admin: Admin, now = Date.now()): Promise<string> {
  const { from, to } = previousWeek(now)
  const lo = Math.max(from, START)
  const { data } = await admin
    .from('social_posts')
    .select('platforms,status')
    .gte('scheduled_at', new Date(lo).toISOString())
    .lt('scheduled_at', new Date(to).toISOString())
  // «Не вышло» split by why (07.12.2026): cancelled = removed on purpose (replaced drafts, stories turned off), expired = not
  // accepted in time, failed = the network refused. Only the last one is a real error.
  type Count = { ok: number; cancelled: number; expired: number; failed: number; wait: number }
  const per: Record<string, Count> = {}
  for (const r of data ?? []) {
    for (const pl of r.platforms as string[]) {
      const c = (per[pl] ??= { ok: 0, cancelled: 0, expired: 0, failed: 0, wait: 0 })
      if (r.status === 'published' || r.status === 'reminded') c.ok++
      else if (r.status === 'cancelled') c.cancelled++
      else if (r.status === 'expired') c.expired++
      else if (r.status === 'failed') c.failed++
      else c.wait++
    }
  }
  const rest = (c: Omit<Count, 'ok'>) =>
    [c.failed && `ошибка ${c.failed}`, c.expired && `не приняты вовремя ${c.expired}`, c.cancelled && `отменены ${c.cancelled}`, c.wait && `ждут ${c.wait}`]
      .filter(Boolean)
      .map((x) => `, ${x}`)
      .join('')
  const iso = (ms: number) => new Date(ms).toISOString()
  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0
  const [catches, players] = await Promise.all([
    count(admin.from('catches').select('id', { count: 'exact', head: true }).gte('caught_at', iso(from)).lt('caught_at', iso(to))),
    count(admin.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', iso(from)).lt('created_at', iso(to))),
  ])
  const lines = Object.entries(per).map(([pl, c]) => `${PLATFORM_LABELS_FALLBACK[pl] ?? pl}: вышло ${c.ok}${rest(c)}`)
  const sum = Object.values(per).reduce(
    (a, c) => ({ ok: a.ok + c.ok, cancelled: a.cancelled + c.cancelled, expired: a.expired + c.expired, failed: a.failed + c.failed, wait: 0 }),
    { ok: 0, cancelled: 0, expired: 0, failed: 0, wait: 0 },
  )
  // Likes, views, followers and sign-ups by link (lib/socialStats.ts); a failure there must not stop the report.
  const social = await socialWeek(admin, from, to)
    .then(socialWeekText)
    .catch((e) => `📣 Соцсети: не получилось собрать (${String(e).slice(0, 150)})`)
  return [
    `📊 Неделя ${day(from)} – ${day(to - 86_400_000)}`,
    '',
    lines.length ? lines.join('\n') : 'Постов в эту неделю не было.',
    lines.length ? `\nВсего: вышло ${sum.ok}${rest(sum)}` : '',
    '',
    `В игре: новых игроков ${players}, уловов ${catches}`,
    '',
    social,
  ]
    .join('\n')
    .trim()
}

export async function sendWeeklyReport(admin: Admin, chatId: number, now = Date.now()) {
  await tg('sendMessage', { chat_id: chatId, text: await weeklyReportText(admin, now) })
}

import { tg } from '@/lib/socialBot'
import type { createAdminClient } from '@/lib/supabase/admin'

// Next week's posts: the /неделя request, and on Friday 18:00 Batumi the request is made by itself when the next week is short.
// The request is a row of social_requests (name 'week-request', migration supabase-drafts/social-week-07-12): token 'pending' → /api/social-bot/pending reports week:1 →
// the Mac runner (tools/social-runner/run.sh) starts Claude on tools/social-week/WEEK.md, which sets 'working'
// (expires_at = now + 3 h), prepares the posts and sets 'done:<N>' (or 'failed:<why>') → the tick tells the owner and removes the row
// (a failed one stays a day as 'told:failed:<why>' for the calendar). Claude not starting at all: run.sh calls /api/social-bot/week-fail.
// 'working' past its expires_at means the Mac run died: the tick says so the same way, so /неделя works again.
// The calendar's «Сделать посты» button asks for posts up to a date: token 'pending:YYYY-MM-DD'. The Mac makes one week per pass,
// sets 'working:<date>' while it runs and puts 'pending:<date>' back while the date is not reached yet (next pass about 10 min later, run.sh).
// Plan: docs/10 Продукт/Продвижение в соцсетях.md

type Admin = ReturnType<typeof createAdminClient>
const TZ_MS = 4 * 3_600_000
const ROW = 'week-request'
const day = (ms: number) => new Date(ms + TZ_MS).toISOString().slice(8, 10) + '.' + new Date(ms + TZ_MS).toISOString().slice(5, 7)

// Next Batumi week: Monday 00:00 .. next Monday 00:00 (UTC ms).
function nextWeek(now: number): { from: number; to: number } {
  const local = new Date(now + TZ_MS)
  const dow = (local.getUTCDay() + 6) % 7
  const from = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - dow + 7) - TZ_MS
  return { from, to: from + 7 * 86_400_000 }
}

export async function requestWeek(admin: Admin): Promise<string> {
  const { data } = await admin.from('social_requests').select('token,expires_at').eq('name', ROW).maybeSingle()
  if (busy(data)) return 'Уже в работе. Как только Mac закончит, я напишу.'
  try {
    await putRequest(admin)
  } catch (e) {
    return `⚠️ Не получилось принять заявку: ${String(e).slice(0, 200)}`
  }
  return 'Принял. Mac начнёт готовить посты на следующую неделю в ближайшие несколько минут (Mac должен быть включён, 7:00–24:00). Когда будет готово, напишу сюда.'
}

// A request is in progress: waiting for the Mac, or the Mac works on it and has not run past its 3 hours.
function busy(row: { token: string; expires_at: string } | null): boolean {
  if (!row) return false
  if (row.token.startsWith('pending')) return true
  return row.token.startsWith('working') && new Date(row.expires_at).getTime() >= Date.now()
}

// The calendar asks: what the request is now (for its button and progress). until: the date asked for, null for a plain /неделя.
// working: a Mac pass runs right now (otherwise the request waits for the next pass, about 10 minutes apart).
// failed: why the last request broke ('failed:<why>', or 'told:failed:<why>' kept a day after the Telegram message).
// next: when the Mac takes the next week (ISO). Between passes WEEK.md puts expires_at = end of the pass + 10 min; a fresh request
// keeps its 14-day expires_at, so only a time within 3 hours counts.
export type RequestState = { busy: boolean; until: string | null; working: boolean; failed: string | null; next: string | null }
export async function requestState(admin: Admin): Promise<RequestState> {
  const { data } = await admin.from('social_requests').select('token,expires_at').eq('name', ROW).maybeSingle()
  const live = Boolean(data) && new Date(data!.expires_at).getTime() >= Date.now()
  const token = data?.token ?? ''
  const failed = token.startsWith('failed:')
    ? token.slice(7)
    : token.startsWith('told:failed:') && live
      ? token.slice(12)
      : token.startsWith('working') && !live
        ? STUCK
        : null
  const until = failed ? null : (token.match(/:(\d{4}-\d{2}-\d{2})$/)?.[1] ?? null)
  const next = token.startsWith('pending:') && new Date(data!.expires_at).getTime() < Date.now() + 3 * 3_600_000 ? data!.expires_at : null
  return { busy: busy(data), until, working: token.startsWith('working') && live, failed, next }
}

const STUCK = 'Mac не закончил за 3 часа'

// The Mac runner (run.sh) says Claude did not even start the pass. Only fixed reasons: the call is not signed,
// so no free text from it reaches the owner. Only a request that waits or runs can be failed.
const RUNNER_FAIL: Record<string, string> = {
  hold: 'Claude на Mac не запускается: его вход заблокирован (claude.ai/restricted). Нужно заново войти в Claude на Mac',
  limit: 'у Claude на Mac закончился лимит, попробуй позже',
  error: 'Claude на Mac сразу завершился с ошибкой (лог на Mac: ~/Library/Logs/range-social-runner.log)',
}
export async function runnerFailed(admin: Admin, code: string): Promise<boolean> {
  const why = RUNNER_FAIL[code]
  if (!why) return false
  const { data } = await admin.from('social_requests').select('token').eq('name', ROW).maybeSingle()
  if (!data || !(data.token.startsWith('pending') || data.token.startsWith('working'))) return false
  const { error } = await admin
    .from('social_requests')
    .update({ token: `failed:${why}` })
    .eq('name', ROW)
    .eq('token', data.token)
  if (error) throw new Error(`week fail not saved: ${error.message}`)
  return true
}

// The calendar's «Сделать посты» button: posts up to the given Batumi day (YYYY-MM-DD), at most 62 days ahead.
export async function requestUntil(admin: Admin, until: string): Promise<{ ok: boolean; text: string }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return { ok: false, text: 'Неверная дата' }
  const end = new Date(`${until}T23:59:00+04:00`).getTime()
  if (Number.isNaN(end) || end < Date.now()) return { ok: false, text: 'Эта дата уже прошла' }
  if (end > Date.now() + 62 * 86_400_000) return { ok: false, text: 'Не дальше двух месяцев вперёд' }
  const { data } = await admin.from('social_requests').select('token,expires_at').eq('name', ROW).maybeSingle()
  if (busy(data)) return { ok: false, text: 'Mac уже готовит посты, дождись конца' }
  try {
    await putRequest(admin, `pending:${until}`)
  } catch (e) {
    return { ok: false, text: `Не получилось принять заявку: ${String(e).slice(0, 200)}` }
  }
  return { ok: true, text: 'Принято. Mac готовит по неделе за проход, пришлю в Telegram, когда закончит' }
}

async function putRequest(admin: Admin, token = 'pending') {
  const { error } = await admin
    .from('social_requests')
    .upsert({ name: ROW, token, expires_at: new Date(Date.now() + 14 * 86_400_000).toISOString(), updated_at: new Date().toISOString() })
  if (error) throw new Error(`week request not saved: ${error.message}`)
}

// The last post that can still go out (UTC ms), or null.
async function lastReady(admin: Admin, now: Date): Promise<number | null> {
  const { data } = await admin
    .from('social_posts')
    .select('scheduled_at')
    .gte('scheduled_at', now.toISOString())
    .not('status', 'in', '(cancelled,expired,failed,published,reminded)')
    .order('scheduled_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return data ? new Date(data.scheduled_at).getTime() : null
}

const WEEKDAY = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']

// /очередь: the last day with posts that can still go out, and how many posts the next week has.
export async function queueStatus(admin: Admin, now = new Date()): Promise<string> {
  const live = '(cancelled,expired,failed,published,reminded)'
  const { data: last } = await admin
    .from('social_posts')
    .select('scheduled_at')
    .gte('scheduled_at', now.toISOString())
    .not('status', 'in', live)
    .order('scheduled_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const { from, to } = nextWeek(now.getTime())
  const { count } = await admin
    .from('social_posts')
    .select('id', { count: 'exact', head: true })
    .gte('scheduled_at', new Date(from).toISOString())
    .lt('scheduled_at', new Date(to).toISOString())
    .not('status', 'in', live)
  const { data: req } = await admin.from('social_requests').select('token').eq('name', ROW).maybeSingle()
  const lines: string[] = []
  if (last) {
    const ms = new Date(last.scheduled_at).getTime()
    lines.push(`📅 Посты готовы до ${day(ms)} (${WEEKDAY[new Date(ms + TZ_MS).getUTCDay()]}) включительно.`)
  } else {
    lines.push('📅 Впереди постов нет.')
  }
  lines.push(`Следующая неделя (${day(from)} – ${day(to - 86_400_000)}): ${count ?? 0} постов.`)
  const reqUntil = req?.token.match(/:(\d{4})-(\d{2})-(\d{2})$/)
  const upTo = reqUntil ? ` до ${reqUntil[3]}.${reqUntil[2]}` : ' на неделю'
  if (req?.token.startsWith('pending')) lines.push(`Заявка${upTo} принята, Mac скоро начнёт.`)
  else if (req?.token.startsWith('working')) lines.push(`Mac сейчас готовит посты${upTo}.`)
  else if ((count ?? 0) < 40) lines.push('Напиши /неделя, чтобы подготовить.')
  return lines.join('\n')
}

export async function weekTick(admin: Admin, chatId: number, now = new Date()) {
  // Done by the Mac → tell the owner.
  const { data: row } = await admin.from('social_requests').select('token,expires_at').eq('name', ROW).maybeSingle()
  if (row?.token.startsWith('done:')) {
    const n = row.token.slice(5)
    const last = await lastReady(admin, now)
    const until = last ? ` Теперь посты есть до ${day(last)}.` : ''
    const text =
      n === '0'
        ? `✅ Посты уже были в очереди, новых не добавлял.${until}`
        : `✅ Посты готовы: добавлено ${n} новых.${until} Принять их можно сразу на catchrange.com/social, тогда они выйдут сами. Те, что не примешь, придут сюда на проверку в 10:00 своего дня. Уже принятые посты больше не придут.`
    await tg('sendMessage', { chat_id: chatId, text })
    await admin.from('social_requests').delete().eq('name', ROW)
    return
  }
  if (row?.token.startsWith('failed:') || (row?.token.startsWith('working') && new Date(row.expires_at).getTime() < now.getTime())) {
    const why = row.token.startsWith('failed:') ? row.token.slice(7).slice(0, 300) : STUCK
    await tg('sendMessage', {
      chat_id: chatId,
      text: `⚠️ Посты не подготовились: ${why}\nНапиши /неделя или нажми «Сделать посты» в календаре, чтобы попробовать ещё раз.`,
    })
    // Kept a day as 'told:failed:<why>': the calendar shows the reason too (not busy, so the button and /неделя work again).
    await admin
      .from('social_requests')
      .update({ token: `told:failed:${why}`, expires_at: new Date(now.getTime() + 86_400_000).toISOString() })
      .eq('name', ROW)
    return
  }
  // Friday 18:00 Batumi (14:00 UTC), once.
  if (now.getUTCDay() !== 5 || now.getUTCHours() !== 14 || now.getUTCMinutes() >= 30 || (row && !row.token.startsWith('told:'))) return
  const key = `weekremind-${now.toISOString().slice(0, 10)}`
  const { data: sent } = await admin.from('social_requests').select('name').eq('name', key).maybeSingle()
  if (sent) return
  const { from, to } = nextWeek(now.getTime())
  const { count } = await admin
    .from('social_posts')
    .select('id', { count: 'exact', head: true })
    .gte('scheduled_at', new Date(from).toISOString())
    .lt('scheduled_at', new Date(to).toISOString())
    .not('status', 'in', '(cancelled,expired,failed)')
  const { error: markError } = await admin
    .from('social_requests')
    .insert({ name: key, token: 'sent', expires_at: new Date(now.getTime() + 86_400_000).toISOString() })
  if (markError) throw new Error(`friday mark not saved: ${markError.message}`)
  if ((count ?? 0) >= 40) return
  await putRequest(admin)
  await tg('sendMessage', {
    chat_id: chatId,
    text: `📅 На следующую неделю (${day(from)} – ${day(to - 86_400_000)}) постов в очереди: ${count ?? 0}. Готовлю сам, напишу, когда будет готово.`,
  })
}

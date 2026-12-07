import { tg } from '@/lib/socialBot'
import type { createAdminClient } from '@/lib/supabase/admin'

// Next week's posts: the /неделя request, and on Friday 18:00 Batumi the request is made by itself when the next week is short.
// The request is a row of social_requests (name 'week-request', migration supabase-drafts/social-week-07-12): token 'pending' → /api/social-bot/pending reports week:1 →
// the Mac runner (tools/social-runner/run.sh) starts Claude on tools/social-week/WEEK.md, which sets 'working'
// (expires_at = now + 3 h), prepares the posts and sets 'done:<N>' (or 'failed:<why>') → the tick tells the owner and removes the row.
// 'working' past its expires_at means the Mac run died: the tick says so and removes the row, so /неделя works again.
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
  const stale = data?.token === 'working' && new Date(data.expires_at).getTime() < Date.now()
  if ((data?.token === 'pending' || data?.token === 'working') && !stale) return 'Уже в работе. Как только Mac закончит, я напишу.'
  try {
    await putRequest(admin)
  } catch (e) {
    return `⚠️ Не получилось принять заявку: ${String(e).slice(0, 200)}`
  }
  return 'Принял. Mac начнёт готовить посты на следующую неделю в ближайшие несколько минут (Mac должен быть включён, 7:00–24:00). Когда будет готово, напишу сюда.'
}

async function putRequest(admin: Admin) {
  const { error } = await admin
    .from('social_requests')
    .upsert({ name: ROW, token: 'pending', expires_at: new Date(Date.now() + 14 * 86_400_000).toISOString(), updated_at: new Date().toISOString() })
  if (error) throw new Error(`week request not saved: ${error.message}`)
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
  if (req?.token === 'pending') lines.push('Заявка на неделю принята, Mac скоро начнёт.')
  else if (req?.token === 'working') lines.push('Mac сейчас готовит посты на неделю.')
  else if ((count ?? 0) < 40) lines.push('Напиши /неделя, чтобы подготовить.')
  return lines.join('\n')
}

export async function weekTick(admin: Admin, chatId: number, now = new Date()) {
  // Done by the Mac → tell the owner.
  const { data: row } = await admin.from('social_requests').select('token,expires_at').eq('name', ROW).maybeSingle()
  if (row?.token.startsWith('done:')) {
    const n = row.token.slice(5)
    const text =
      n === '0'
        ? '✅ Посты на следующую неделю уже были в очереди, новых не добавлял.'
        : `✅ Посты на следующую неделю готовы: ${n}. Все посты дня придут в 10:00, без «Принять» ничего не выйдет.`
    await tg('sendMessage', { chat_id: chatId, text })
    await admin.from('social_requests').delete().eq('name', ROW)
    return
  }
  if (row?.token.startsWith('failed:') || (row?.token === 'working' && new Date(row.expires_at).getTime() < now.getTime())) {
    const why = row.token.startsWith('failed:') ? row.token.slice(7).slice(0, 300) : 'Mac не закончил за 3 часа'
    await tg('sendMessage', { chat_id: chatId, text: `⚠️ Посты на следующую неделю не подготовились: ${why}\nНапиши /неделя, чтобы попробовать ещё раз.` })
    await admin.from('social_requests').delete().eq('name', ROW)
    return
  }
  // Friday 18:00 Batumi (14:00 UTC), once.
  if (now.getUTCDay() !== 5 || now.getUTCHours() !== 14 || now.getUTCMinutes() >= 30 || row) return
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
  const { error: markError } = await admin.from('social_requests').insert({ name: key, token: 'sent', expires_at: new Date(now.getTime() + 86_400_000).toISOString() })
  if (markError) throw new Error(`friday mark not saved: ${markError.message}`)
  if ((count ?? 0) >= 40) return
  await putRequest(admin)
  await tg('sendMessage', {
    chat_id: chatId,
    text: `📅 На следующую неделю (${day(from)} – ${day(to - 86_400_000)}) постов в очереди: ${count ?? 0}. Готовлю сам, напишу, когда будет готово.`,
  })
}

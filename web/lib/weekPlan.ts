import { tg } from '@/lib/socialBot'
import type { createAdminClient } from '@/lib/supabase/admin'

// Friday reminder «на следующую неделю постов нет» and the /неделя request.
// The request is a row of social_tokens (name 'week-request'): token 'pending' → the Mac task (tools/social-week/WEEK.md)
// takes it ('working'), prepares the posts and sets 'done:<N>' → the tick tells the owner and removes the row.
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
  const { data } = await admin.from('social_tokens').select('token').eq('name', ROW).maybeSingle()
  if (data?.token === 'pending' || data?.token === 'working') return 'Уже в работе. Как только Mac закончит, я напишу.'
  await admin.from('social_tokens').upsert({ name: ROW, token: 'pending', expires_at: new Date(Date.now() + 14 * 86_400_000).toISOString() })
  return 'Принял. Mac начнёт готовить посты на следующую неделю в ближайшие 10 минут (приложение Claude должно быть открыто). Когда будет готово, напишу сюда.'
}

export async function weekTick(admin: Admin, chatId: number, now = new Date()) {
  // Done by the Mac → tell the owner.
  const { data: row } = await admin.from('social_tokens').select('token').eq('name', ROW).maybeSingle()
  if (row?.token.startsWith('done:')) {
    const n = row.token.slice(5)
    await tg('sendMessage', { chat_id: chatId, text: `✅ Посты на следующую неделю готовы: ${n}. Превью придут за час до выхода, без «Принять» ничего не выйдет.` })
    await admin.from('social_tokens').delete().eq('name', ROW)
    return
  }
  // Friday 18:00 Batumi (14:00 UTC), once.
  if (now.getUTCDay() !== 5 || now.getUTCHours() !== 14 || now.getUTCMinutes() >= 30 || row) return
  const key = `weekremind-${now.toISOString().slice(0, 10)}`
  const { data: sent } = await admin.from('social_tokens').select('name').eq('name', key).maybeSingle()
  if (sent) return
  const { from, to } = nextWeek(now.getTime())
  const { count } = await admin
    .from('social_posts')
    .select('id', { count: 'exact', head: true })
    .gte('scheduled_at', new Date(from).toISOString())
    .lt('scheduled_at', new Date(to).toISOString())
    .not('status', 'in', '(cancelled,expired,failed)')
  await admin.from('social_tokens').insert({ name: key, token: 'sent', expires_at: new Date(now.getTime() + 86_400_000).toISOString() })
  if ((count ?? 0) >= 3) return
  await tg('sendMessage', {
    chat_id: chatId,
    text: `📅 На следующую неделю (${day(from)} – ${day(to - 86_400_000)}) постов в очереди: ${count ?? 0}. Напиши /неделя, и я подготовлю.`,
  })
}

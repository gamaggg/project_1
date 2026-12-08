import { NextResponse } from 'next/server'
import { withErrorReport } from '@/lib/serverErrors'
import { newEditKey } from '@/lib/postRevision'
import { escapeHtml, ownerChatId, previewHtml, readPost, tg, whenText } from '@/lib/socialBot'
import { loadCalendar, ownerAdmin } from '@/lib/socialAdmin'
import { requestState, requestUntil } from '@/lib/weekPlan'

// The calendar's buttons (/social). Only a signed-in super admin. Same rules as the bot's buttons:
//   approve: draft/sent → approved (goes out by itself at its time)
//   cancel:  draft/sent/approved/changes → cancelled
//   change:  draft/sent/approved/changes → changes + feedback (the Mac rewrites it and sends a new preview, EDITS.md)
//   move:    draft/sent/approved → new time (sent goes back to draft so the new time gets a fresh preview)
//   approveDay: every draft/sent post of one Batumi day → approved
//   approveDays: the same for several picked days (days, up to 62)
//   approveMany / cancelMany: the same picture going to several networks, decided once (ids, up to 30)
//   changeMany: one change for all of them; captions._group ties them so the Mac redoes the picture once and every text (EDITS.md)
//   requestPosts: ask the Mac for posts up to a Batumi day (lib/weekPlan.ts requestUntil, «Сделать посты»)
// A post already previewed in Telegram gets its preview updated there too.
const nowIso = () => new Date().toISOString()

type Body = { action?: string; id?: number; ids?: number[]; text?: string; at?: string; day?: string; days?: string[]; until?: string }

async function handleGET() {
  const { admin } = await ownerAdmin()
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  const [posts, request] = await Promise.all([loadCalendar(admin), requestState(admin)])
  return NextResponse.json({ posts, request }, { headers: { 'Cache-Control': 'no-store' } })
}

async function handlePOST(req: Request) {
  const { admin } = await ownerAdmin()
  if (!admin) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  const b = (await req.json().catch(() => ({}))) as Body
  const chatId = await ownerChatId(admin)
  const note = async (tgMessageId: number | null, html: string) => {
    if (!chatId || !tgMessageId) return
    await tg('editMessageText', { chat_id: chatId, message_id: tgMessageId, text: html, parse_mode: 'HTML' }).catch(() => {})
  }
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

  if (b.action === 'requestPosts') {
    const r = await requestUntil(admin, b.until ?? '')
    if (!r.ok) return fail(r.text, 409)
    return NextResponse.json({ ok: true, message: r.text, request: await requestState(admin) })
  }

  // Several posts at once: only those still in a status that allows it; a sent preview in Telegram is updated too.
  const decideRows = async (rows: Record<string, unknown>[], status: 'approved' | 'cancelled') => {
    const from = status === 'approved' ? ['draft', 'sent'] : ['draft', 'sent', 'approved', 'changes']
    let n = 0
    for (const r of rows) {
      const p = readPost(r)
      if (!from.includes(p.status)) continue
      const { data: changed } = await admin
        .from('social_posts')
        .update({ status, decided_at: nowIso(), updated_at: nowIso() })
        .eq('id', p.id)
        .eq('status', p.status)
        .select('id')
      if (!changed?.length) continue
      n++
      if (p.status === 'sent')
        await note(p.tg_message_id, previewHtml(p, status === 'approved' ? `✅ <b>Принято на сайте.</b> Выйдет ${escapeHtml(whenText(p.scheduled_at))}.` : '❌ <b>Отменён на сайте.</b>'))
    }
    return n
  }

  if (b.action === 'approveDay') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.day ?? '')) return fail('Неверный день')
    const from = new Date(`${b.day}T00:00:00+04:00`)
    const to = new Date(from.getTime() + 86_400_000)
    const { data: rows } = await admin
      .from('social_posts')
      .select('*')
      .in('status', ['draft', 'sent'])
      .gte('scheduled_at', from.toISOString())
      .lt('scheduled_at', to.toISOString())
    const n = await decideRows(rows ?? [], 'approved')
    return NextResponse.json({ ok: true, count: n, posts: await loadCalendar(admin) })
  }

  // Several Batumi days picked in the calendar («Выбрать дни»), up to two months.
  if (b.action === 'approveDays') {
    const days = Array.isArray(b.days) ? [...new Set(b.days.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d))))].slice(0, 62) : []
    if (!days.length) return fail('Не выбраны дни')
    let n = 0
    for (const day of days) {
      const from = new Date(`${day}T00:00:00+04:00`)
      const to = new Date(from.getTime() + 86_400_000)
      const { data: rows } = await admin
        .from('social_posts')
        .select('*')
        .in('status', ['draft', 'sent'])
        .gte('scheduled_at', from.toISOString())
        .lt('scheduled_at', to.toISOString())
      n += await decideRows(rows ?? [], 'approved')
    }
    return NextResponse.json({ ok: true, count: n, posts: await loadCalendar(admin) })
  }

  if (b.action === 'changeMany') {
    const text = (b.text ?? '').trim()
    if (!text) return fail('Напиши, что поменять')
    const ids = Array.isArray(b.ids) ? b.ids.map(Number).filter(Number.isFinite).slice(0, 30) : []
    if (!ids.length) return fail('Нет постов')
    const { data: rows } = await admin.from('social_posts').select('*').in('id', ids)
    const group = `g${ids[0]}-${Date.now()}`
    let n = 0
    for (const r of rows ?? []) {
      const p = readPost(r)
      if (!['draft', 'sent', 'approved', 'changes'].includes(p.status)) continue
      const feedback = [p.feedback, text].filter(Boolean).join('\n— ')
      const { data: changed } = await admin
        .from('social_posts')
        .update({
          status: 'changes',
          captions: { ...p.captions, _edit_key: newEditKey(), _group: group },
          feedback: feedback.slice(0, 4000),
          decided_at: nowIso(),
          updated_at: nowIso(),
        })
        .eq('id', p.id)
        .eq('status', p.status)
        .select('id')
      if (!changed?.length) continue
      n++
      if (p.status === 'sent') await note(p.tg_message_id, previewHtml(p, `✏️ <b>Правка с сайта (во всех соцсетях поста):</b> ${escapeHtml(text.slice(0, 500))}\nПришлю новый вариант.`))
    }
    if (!n) return fail('Эти посты уже нельзя поменять', 409)
    return NextResponse.json({ ok: true, count: n, posts: await loadCalendar(admin) })
  }

  if (b.action === 'approveMany' || b.action === 'cancelMany') {
    const ids = Array.isArray(b.ids) ? b.ids.map(Number).filter(Number.isFinite).slice(0, 30) : []
    if (!ids.length) return fail('Нет постов')
    const { data: rows } = await admin.from('social_posts').select('*').in('id', ids)
    const n = await decideRows(rows ?? [], b.action === 'approveMany' ? 'approved' : 'cancelled')
    return NextResponse.json({ ok: true, count: n, posts: await loadCalendar(admin) })
  }

  const id = Number(b.id)
  if (!Number.isFinite(id)) return fail('Нет поста')
  const { data: row } = await admin.from('social_posts').select('*').eq('id', id).maybeSingle()
  if (!row) return fail('Пост не найден', 404)
  const p = readPost(row)
  const allowed: Record<string, string[]> = {
    approve: ['draft', 'sent'],
    cancel: ['draft', 'sent', 'approved', 'changes'],
    change: ['draft', 'sent', 'approved', 'changes'],
    move: ['draft', 'sent', 'approved'],
  }
  const ok = allowed[b.action ?? '']
  if (!ok) return fail('Неизвестное действие')
  if (!ok.includes(p.status)) return fail('С этим постом так уже нельзя: он ' + (p.status === 'published' || p.status === 'reminded' ? 'уже вышел' : 'не выйдет или уже решён'), 409)

  if (b.action === 'approve' || b.action === 'cancel') {
    const status = b.action === 'approve' ? 'approved' : 'cancelled'
    const { data: changed } = await admin.from('social_posts').update({ status, decided_at: nowIso(), updated_at: nowIso() }).eq('id', id).eq('status', p.status).select('id')
    if (!changed?.length) return fail('Пост успел измениться, обнови страницу', 409)
    if (p.status === 'sent') await note(p.tg_message_id, previewHtml(p, status === 'approved' ? `✅ <b>Принято на сайте.</b> Выйдет ${escapeHtml(whenText(p.scheduled_at))}.` : '❌ <b>Отменён на сайте.</b>'))
  } else if (b.action === 'change') {
    const text = (b.text ?? '').trim()
    if (!text) return fail('Напиши, что поменять')
    const feedback = [p.feedback, text].filter(Boolean).join('\n— ')
    await admin
      .from('social_posts')
      .update({ status: 'changes', captions: { ...p.captions, _edit_key: newEditKey() }, feedback: feedback.slice(0, 4000), decided_at: nowIso(), updated_at: nowIso() })
      .eq('id', id)
    if (p.status === 'sent') await note(p.tg_message_id, previewHtml(p, `✏️ <b>Правка с сайта:</b> ${escapeHtml(text.slice(0, 500))}\nПришлю новый вариант.`))
  } else if (b.action === 'move') {
    const at = new Date(b.at ?? '')
    if (Number.isNaN(at.getTime())) return fail('Неверное время')
    if (at.getTime() < Date.now() + 5 * 60_000) return fail('Время должно быть хотя бы через 5 минут')
    const status = p.status === 'sent' ? 'draft' : p.status
    await admin.from('social_posts').update({ scheduled_at: at.toISOString(), status, updated_at: nowIso() }).eq('id', id)
    if (p.status === 'sent') await note(p.tg_message_id, previewHtml(p, `🕕 <b>Перенесён на сайте</b> на ${escapeHtml(whenText(at.toISOString()))}. Превью придёт заново.`))
  }
  return NextResponse.json({ ok: true, posts: await loadCalendar(admin) })
}

export const GET = withErrorReport('social-admin', handleGET)
export const POST = withErrorReport('social-admin', handlePOST)

import { randomUUID } from 'crypto'
import { DECIDE_KEYBOARD, escapeHtml, previewHtml, readPost, sendMedia, tg } from '@/lib/socialBot'
import { fillLive } from '@/lib/livePlaceholders'
import type { createAdminClient } from '@/lib/supabase/admin'

// A change asked for in the bot («Изменить» + text) is made by the Mac (tools/social-edits/EDITS.md) without the owner:
//   webhook → status 'changes' + a one-time key captions._edit_key →
//   the Mac asks /api/social-bot/post-slot for an upload address (new picture) and updates the post →
//   the Mac calls /api/social-bot/post-done → the new preview with the buttons goes to the owner at once.
// Plan: docs/10 Продукт/Продвижение в соцсетях.md

type Admin = ReturnType<typeof createAdminClient>

export const newEditKey = () => randomUUID()

// The post of the key (status 'changes' only), else null.
export async function postByEditKey(admin: Admin, id: number, key: string | null) {
  if (!Number.isFinite(id) || !key) return null
  const { data } = await admin.from('social_posts').select('*').eq('id', id).maybeSingle()
  if (!data || data.status !== 'changes') return null
  const p = readPost(data)
  return p.captions._edit_key === key ? p : null
}

const withoutEditNotes = (c: Record<string, unknown>) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== '_edit_key' && k !== '_working'))

// The new preview with «Принять / Изменить / Отменить». A time that is already near or past moves to an hour from now
// (otherwise the tick would let the post expire before the owner looks).
export async function sendRevisedPreview(admin: Admin, chatId: number, id: number): Promise<void> {
  const { data } = await admin.from('social_posts').select('*').eq('id', id).maybeSingle()
  if (!data) return
  let p = readPost(data)
  p = await fillLive(admin, p)
  const soon = Date.now() + 45 * 60_000
  const scheduled = new Date(p.scheduled_at).getTime() < soon ? new Date(Date.now() + 60 * 60_000).toISOString() : p.scheduled_at
  const mediaNote = await sendMedia(chatId, p)
  const text = `✏️ <b>Исправил по твоей правке:</b>\n` + previewHtml({ ...p, scheduled_at: scheduled }) + (mediaNote ? `\n\n${escapeHtml(mediaNote)}` : '')
  const msg = await tg<{ message_id: number }>('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    reply_markup: DECIDE_KEYBOARD(p.id),
  })
  await admin
    .from('social_posts')
    .update({
      status: 'sent',
      scheduled_at: scheduled,
      captions: withoutEditNotes(p.captions) as never,
      feedback: null,
      tg_message_id: msg.message_id,
      preview_sent_at: new Date().toISOString(),
      error: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', p.id)
    .eq('status', 'changes')
}

import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { withErrorReport } from '@/lib/serverErrors'
import { ownerChatId, tg } from '@/lib/socialBot'
import { postByEditKey, sendRevisedPreview } from '@/lib/postRevision'

// The Mac says the change is made (the post is already updated in the table): the new preview with the buttons goes to the owner.
// With &fail=<text> the Mac could not do it: the owner gets the reason instead. Plan: tools/social-edits/EDITS.md
async function handleGET(req: Request) {
  const url = new URL(req.url)
  const id = Number(url.searchParams.get('post'))
  const admin = createAdminClient()
  const p = await postByEditKey(admin, id, url.searchParams.get('t'))
  if (!p) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  const chatId = await ownerChatId(admin)
  if (!chatId) return NextResponse.json({ error: 'no owner' }, { status: 409 })
  const fail = url.searchParams.get('fail')
  if (fail) {
    await tg('sendMessage', { chat_id: chatId, text: `⚠️ Не получилось исправить пост #${p.id}: ${fail.slice(0, 300)}\nПопробуй написать правку ещё раз (ответом на превью).` })
    return NextResponse.json({ ok: true, failed: true })
  }
  await sendRevisedPreview(admin, chatId, p.id)
  return NextResponse.json({ ok: true })
}

export const GET = withErrorReport('social-bot/post-done', handleGET)

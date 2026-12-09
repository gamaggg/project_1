import { NextResponse } from 'next/server'
import { isCronRequest } from '@/lib/cronAuth'
import { createAdminClient } from '@/lib/supabase/admin'
import { withErrorReport } from '@/lib/serverErrors'
import {
  DECIDE_KEYBOARD,
  PREVIEW_LEAD_MIN,
  WEBHOOK_URL,
  botConfigured,
  escapeHtml,
  ownerChatId,
  platformsText,
  previewHtml,
  publishedCaptions,
  readPost,
  sendMedia,
  tg,
  type SocialPost,
} from '@/lib/socialBot'
import { facebookConfigured, publishToFacebook } from '@/lib/facebookPublish'
import { instagramConfigured, publishToInstagram } from '@/lib/instagramPublish'
import { sendReadyJobs } from '@/lib/videoJobs'
import { sendWeeklyReport } from '@/lib/weeklyReport'
import { weekTick } from '@/lib/weekPlan'
import { fillLive } from '@/lib/livePlaceholders'
import { publishToTelegram, telegramChannelConfigured } from '@/lib/telegramChannel'
import { publishToYouTube, youtubeConfigured } from '@/lib/youtubePublish'
import { publishToTikTok, tiktokConfigured } from '@/lib/tiktokPublish'
import { ensureThreadsToken, publishToThreads, threadsConfigured } from '@/lib/threadsPublish'

// Called every 5 minutes by the social-bot-tick cron job (only when there is
// work, and once an hour to check the webhook). In order:
//   1. the bot's webhook points at /api/social-bot/webhook (set it if not);
//   2. a post whose time came without «Принять» is marked expired — it does not go out;
//   3. an accepted post whose time came: «Пора выкладывать» with the files and the
//      text to copy (until a platform publishes by itself, the owner posts by hand);
//   4. previews: the whole day at 10:00 Batumi (one «Принять всё» button), later additions as they come.
// Plan: docs/10 Продукт/Продвижение в соцсетях.md

const BATCH = 10
const PREVIEW_BATCH = 25
// From this Batumi hour the day's posts are sent for approval together.
const DAILY_BATCH_HOUR = 10

async function handleGET(req: Request) {
  if (!isCronRequest(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!botConfigured()) return NextResponse.json({ skipped: 'SOCIAL_BOT_TOKEN or SOCIAL_BOT_WEBHOOK_SECRET not set' })

  const admin = createAdminClient()
  const report = { webhook: 'ok', expired: 0, reminded: 0, published: 0, previews: 0, errors: [] as string[] }

  const info = await tg<{ url?: string }>('getWebhookInfo', {})
  if (info.url !== WEBHOOK_URL) {
    await tg('setWebhook', {
      url: WEBHOOK_URL,
      secret_token: process.env.SOCIAL_BOT_WEBHOOK_SECRET,
      allowed_updates: ['message', 'callback_query'],
    })
    report.webhook = 'set'
  }

  const chatId = await ownerChatId(admin)
  if (!chatId) return NextResponse.json({ ...report, skipped: 'no owner telegram' })
  const now = new Date()

  // The Threads token is renewed by itself (60-day token); a failure is reported to
  // the owner at most once an hour (the tick runs every 5 minutes when there is work).
  try {
    const renewed = await ensureThreadsToken(admin)
    if (renewed) await tg('sendMessage', { chat_id: chatId, text: `🔑 ${renewed}` })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    report.errors.push(`threads token: ${msg}`)
    if (now.getUTCMinutes() < 5) await tg('sendMessage', { chat_id: chatId, text: `⚠️ Токен Threads не обновился: ${msg.slice(0, 300)}\nЕсли так будет и дальше, создай новый в «Генераторе маркеров» и вставь в Vercel (THREADS_ACCESS_TOKEN).` }).catch(() => {})
  }

  // 2. Time is up without a decision.
  const { data: late } = await admin
    .from('social_posts')
    .select('*')
    .in('status', ['draft', 'sent'])
    .lte('scheduled_at', now.toISOString())
    .limit(BATCH)
  for (const row of late ?? []) {
    const p = readPost(row)
    const { error } = await admin.from('social_posts').update({ status: 'expired', updated_at: now.toISOString() }).eq('id', p.id).in('status', ['draft', 'sent'])
    if (error) {
      report.errors.push(`expire #${p.id}: ${error.message}`)
      continue
    }
    report.expired++
    try {
      if (p.tg_message_id) {
        await tg('editMessageText', {
          chat_id: chatId,
          message_id: p.tg_message_id,
          text: previewHtml(p, '⏰ <b>Время вышло без ответа, пост не вышел.</b>'),
          parse_mode: 'HTML',
        })
      } else {
        await tg('sendMessage', { chat_id: chatId, text: `⏰ Пост #${p.id} не успел уйти на согласование, время прошло. Он не вышел.` })
      }
    } catch (err) {
      report.errors.push(`expire msg #${p.id}: ${err instanceof Error ? err.message : err}`)
    }
  }

  // 3. Accepted and due: time to post by hand.
  const { data: due } = await admin
    .from('social_posts')
    .select('*')
    .eq('status', 'approved')
    .lte('scheduled_at', now.toISOString())
    .limit(BATCH)
  for (const row of due ?? []) {
    const p = readPost(row)
    try {
      // Threads goes out by itself; the other platforms are still posted by hand.
      let manual = p
      if (p.platforms.includes('threads') && threadsConfigured()) {
        let link = typeof p.captions._threads_link === 'string' ? p.captions._threads_link : null
        if (!p.captions._threads_id) {
          try {
            const done = await publishToThreads(p)
            link = done.link
            await admin
              .from('social_posts')
              .update({ captions: { ...p.captions, _threads_id: done.id, _threads_link: done.link ?? '' }, updated_at: new Date().toISOString() })
              .eq('id', p.id)
            report.published++
            // The note is apart from the publishing: a Telegram hiccup must not read as «не вышел» (#131, 09.12.2026).
            await tg('sendMessage', { chat_id: chatId, text: `✅ #${p.id} вышел в Threads.${link ? `\n${link}` : ''}`, link_preview_options: { is_disabled: true } }).catch(() => {})
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            report.errors.push(`threads #${p.id}: ${msg}`)
            await tg('sendMessage', { chat_id: chatId, text: `⚠️ #${p.id} не вышел в Threads сам: ${msg.slice(0, 300)}\nВыложи его в Threads вручную.` }).catch(() => {})
          }
        }
        if (p.captions._threads_id || link) manual = { ...p, platforms: p.platforms.filter((x) => x !== 'threads') }
      }
      // Instagram (feed/Reels and Stories), the Facebook Page, TikTok, YouTube and the Telegram channel go out by themselves too, once each.
      const auto: [string, string, () => Promise<{ id: string; link: string | null }>][] = []
      if (instagramConfigured()) {
        auto.push(['instagram', 'Instagram', () => publishToInstagram(p, false)])
        auto.push(['instagram_story', 'истории Instagram', () => publishToInstagram(p, true)])
      }
      if (facebookConfigured()) auto.push(['facebook', 'Facebook', () => publishToFacebook(p)])
      if (tiktokConfigured()) auto.push(['tiktok', 'TikTok', () => publishToTikTok(admin, p)])
      if (youtubeConfigured()) auto.push(['youtube', 'YouTube', () => publishToYouTube(p)])
      if (telegramChannelConfigured()) auto.push(['telegram', 'Telegram-канал', () => publishToTelegram(p)])
      for (const [platform, label, publish] of auto) {
        if (!p.platforms.includes(platform)) continue
        // captions._manual = '1': the owner posts this one by hand (e.g. a Reel with a trending sound picked in the app),
        // so the bot only sends the file and the text at the time (the «Пора выкладывать» reminder).
        if (p.captions._manual === '1') continue
        const key = `_${platform}_id`
        let done = typeof p.captions[key] === 'string' && p.captions[key] !== ''
        if (!done) {
          try {
            const res = await publish()
            const { data: fresh } = await admin.from('social_posts').select('captions').eq('id', p.id).single()
            const captions = { ...(fresh?.captions as Record<string, string> | null), [key]: res.id, [`_${platform}_link`]: res.link ?? '' }
            await admin.from('social_posts').update({ captions, updated_at: new Date().toISOString() }).eq('id', p.id)
            report.published++
            done = true
            // Apart from the publishing: a dropped Telegram note must not turn a post that is out into «не вышел» (#131, 09.12.2026).
            await tg('sendMessage', { chat_id: chatId, text: `✅ #${p.id} вышел в ${label}.${res.link ? `\n${res.link}` : ''}`, link_preview_options: { is_disabled: true } }).catch(() => {})
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            report.errors.push(`${platform} #${p.id}: ${msg}`)
            await tg('sendMessage', { chat_id: chatId, text: `⚠️ #${p.id} не вышел в ${label} сам: ${msg.slice(0, 300)}\nВыложи его туда вручную.` }).catch(() => {})
          }
        }
        if (done) manual = { ...manual, platforms: manual.platforms.filter((x) => x !== platform) }
      }
      if (manual.platforms.length === 0) {
        await admin.from('social_posts').update({ status: 'published', published_at: new Date().toISOString(), error: null, updated_at: new Date().toISOString() }).eq('id', p.id)
        continue
      }
      await remind(chatId, manual)
      await admin.from('social_posts').update({ status: 'reminded', error: null, updated_at: new Date().toISOString() }).eq('id', p.id)
      report.reminded++
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      report.errors.push(`remind #${p.id}: ${msg}`)
      await admin.from('social_posts').update({ error: msg.slice(0, 500) }).eq('id', p.id)
    }
  }

  // 4. Previews. From 10:00 Batumi the whole day's posts come at once (the owner accepts them in one go);
  // before that, only posts due within the hour (a post added or moved in the early morning).
  const batumi = new Date(now.getTime() + 4 * 3_600_000)
  const batumiDay = batumi.toISOString().slice(0, 10)
  const dayEnd = new Date(`${batumiDay}T00:00:00+04:00`).getTime() + 86_400_000
  const previewUntil = batumi.getUTCHours() >= DAILY_BATCH_HOUR ? Math.max(dayEnd, now.getTime() + PREVIEW_LEAD_MIN * 60_000) : now.getTime() + PREVIEW_LEAD_MIN * 60_000
  const { data: soon } = await admin
    .from('social_posts')
    .select('*')
    .eq('status', 'draft')
    .gt('scheduled_at', now.toISOString())
    .lte('scheduled_at', new Date(previewUntil).toISOString())
    .order('scheduled_at')
    .limit(PREVIEW_BATCH)
  // A post may ask for its preview earlier: captions._preview_at (ISO). The New Year post at 00:00 comes at 11:00 on
  // 31.12, so the owner accepts it by day and its numbers are filled then (07.12.2026).
  const { data: early } = await admin
    .from('social_posts')
    .select('*')
    .eq('status', 'draft')
    .gt('scheduled_at', now.toISOString())
    .lte('captions->>_preview_at', now.toISOString())
    .order('scheduled_at')
    .limit(PREVIEW_BATCH)
  const previews = [...(soon ?? []), ...(early ?? []).filter((e) => !(soon ?? []).some((s) => s.id === e.id))]
  for (const row of previews) {
    let p = readPost(row)
    try {
      p = await fillLive(admin, p) // {catches_total}, {to_2000} … become the real numbers now
      const mediaNote = await sendMedia(chatId, p)
      const text = previewHtml(p) + (mediaNote ? `\n\n${escapeHtml(mediaNote)}` : '')
      const msg = await tg<{ message_id: number }>('sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        reply_markup: DECIDE_KEYBOARD(p.id),
      })
      await admin
        .from('social_posts')
        .update({ status: 'sent', tg_message_id: msg.message_id, preview_sent_at: new Date().toISOString(), error: null, updated_at: new Date().toISOString() })
        .eq('id', p.id)
        .eq('status', 'draft')
      report.previews++
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      report.errors.push(`preview #${p.id}: ${msg}`)
      await admin.from('social_posts').update({ error: msg.slice(0, 500) }).eq('id', p.id)
    }
  }

  // One button for the whole day: «Принять всё» accepts every post of this Batumi day that waits for an answer.
  if (report.previews >= 2) {
    await tg('sendMessage', {
      chat_id: chatId,
      text: `📋 Посты на сегодня выше (${report.previews}). Если всё хорошо, прими их одной кнопкой. Любой пост можно поправить или отменить отдельно.`,
      reply_markup: { inline_keyboard: [[{ text: `✅ Принять всё за ${batumiDay.slice(8, 10)}.${batumiDay.slice(5, 7)}`, callback_data: `sp:okall:${batumiDay}` }]] },
    }).catch((e) => report.errors.push(`okall msg: ${String(e).slice(0, 200)}`))
  }

  // Monday 10:00 Batumi (06:00 UTC): the report for the past week, once (the tick runs at least every hour).
  if (now.getUTCDay() === 1 && now.getUTCHours() === 6 && now.getUTCMinutes() < 30) {
    const { data: sent } = await admin.from('social_tokens').select('name').eq('name', `report-${now.toISOString().slice(0, 10)}`).maybeSingle()
    if (!sent) {
      await sendWeeklyReport(admin, chatId).catch((e) => report.errors.push(`report: ${String(e).slice(0, 200)}`))
      await admin.from('social_tokens').insert({ name: `report-${now.toISOString().slice(0, 10)}`, token: 'sent', expires_at: new Date(now.getTime() + 86_400_000).toISOString() })
    }
  }

  // Friday reminder about the next week and the «done» message from the Mac.
  await weekTick(admin, chatId).catch((e) => report.errors.push(`week: ${String(e).slice(0, 200)}`))

  // Reminders to the owner (08.12.2026): social_requests rows named 'remind:<anything>', token = the text, expires_at = when.
  // Sent once and deleted; Claude puts them in when the owner asks «напомни мне в тг …».
  try {
    const { data: reminders } = await admin.from('social_requests').select('name,token').like('name', 'remind:%').lte('expires_at', now.toISOString()).limit(5)
    for (const r of reminders ?? []) {
      const { data: gone } = await admin.from('social_requests').delete().eq('name', r.name).select('name')
      if (gone?.length) await tg('sendMessage', { chat_id: chatId, text: `⏰ ${r.token}` })
    }
  } catch (e) {
    report.errors.push(`remind: ${String(e).slice(0, 200)}`)
  }

  // 5. Finished videos from the owner's own footage (video_jobs) go back to him with the caption and the buttons.
  try {
    await sendReadyJobs(admin, chatId)
  } catch (err) {
    report.errors.push(`video jobs: ${err instanceof Error ? err.message : err}`)
  }

  return NextResponse.json(report)
}

// «Пора выкладывать»: the files again, then each platform's text in a block
// that copies with one tap, and «Выложил» to mark it done.
async function remind(chatId: number, p: SocialPost) {
  const mediaNote = await sendMedia(chatId, p)
  const texts: [string, string][] = [['Текст', p.body || '(без текста)']]
  for (const [platform, text] of publishedCaptions(p)) if (p.platforms.includes(platform)) texts.push([`Для ${platform}`, text])
  // One message per text, each cut to Telegram's limit, so a long text never breaks the markup.
  for (const [label, text] of texts) {
    await tg('sendMessage', { chat_id: chatId, text: `<b>${escapeHtml(label)}:</b>\n<pre>${escapeHtml(text.slice(0, 3800))}</pre>`, parse_mode: 'HTML' })
  }
  const head = [`⏰ <b>Пора выкладывать #${p.id}</b>`, `📍 ${escapeHtml(platformsText(p))}`, 'Текст выше: нажми на блок, и он скопируется.']
  if (mediaNote) head.push('', escapeHtml(mediaNote))
  await tg('sendMessage', {
    chat_id: chatId,
    text: head.join('\n'),
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [[{ text: '✅ Выложил', callback_data: `sp:done:${p.id}` }]] },
  })
}

export const GET = withErrorReport('social-bot/tick', handleGET)

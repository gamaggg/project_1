import { NextResponse } from 'next/server'
import { isCronRequest } from '@/lib/cronAuth'
import { createAdminClient } from '@/lib/supabase/admin'
import { setCurrentLanguage, tn } from '@/lib/i18n/runtime'
import { isLang, type Lang } from '@/lib/i18n/core'
import { withErrorReport } from '@/lib/serverErrors'
import { cityForSectorId } from '@/lib/data/city'
import { buildWidget } from '@/lib/telegram/widgets/build'
import { first, renderMessage, renderWeekPack, WEEK_PACK_KINDS, type NotificationRef } from '@/lib/telegram/renderNotification'

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const TELEGRAM_API = `https://api.telegram.org/bot${BOT_TOKEN}`
// Same reasoning as send-broadcasts: Telegram allows ~30 messages/second
// bot-wide, and this is polled every minute, so a batch this size stays far
// under the limit while keeping each invocation short.
const BATCH_SIZE = 30
// A row that keeps failing for a reason that isn't "blocked" (a network
// blip, a transient 5xx from Telegram) is retried a couple of times and then
// left alone rather than re-attempted every minute forever.
const MAX_ATTEMPTS = 3
// A row is claimed before it is sent: pushed this far ahead so the next minute's
// run (this one may still be waiting on Telegram) leaves it alone. It is also
// the pause before a retry after a failed send.
const CLAIM_MS = 3 * 60_000
// Longest wait for Telegram's answer to one message.
const SEND_TIMEOUT_MS = 15_000
// The Monday trio — the week's rating, the clan's chest, the clan battle — goes as one message (renderWeekPack).
const PACK = new Set<string>(WEEK_PACK_KINDS)
// Where the trio is not held overnight, each of its rows waits until this far past the hour it was made in.
const PACK_TOGETHER_MS = 15 * 60_000

// Goes once, under the first message to someone whose notifications were
// switched on for them — they'd pressed /start in the bot but never chose
// (profiles.tg_auto_enabled_at): what these messages are and how to stop them.
// (tg.autoOn in the dictionary.)

// Polled every minute by a Supabase pg_cron job (same arrangement as
// send-broadcasts/send-followups — Vercel Cron can't run per-minute on the
// Hobby plan). Only picks up rows whose deliver_after has passed, which is
// what holds messages raised overnight until 08:00 local (see
// notification_deliver_after) — every kind, including follow_catch, is sent
// as its own message as soon as that allows, one row in means one message
// out, except the Monday trio (PACK), which goes as one. (A run of catches by the same angler is already one row: the queueing
// trigger skips a follow_catch within 3 hours of the previous one.)
async function handleGET(req: Request) {
  if (!isCronRequest(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()
  const { data: due, error } = await admin
    .from('telegram_outbox')
    .select(
      'id, chat_id, attempts, notifications!inner(kind, created_at, territory_id, catch_id, user_id, actor_id, payload, actor:profiles!notifications_actor_id_fkey(display_name, public_id), owner:profiles!notifications_user_id_fkey(tg_auto_enabled_at, tg_auto_notice_at))'
    )
    .is('sent_at', null)
    .lte('deliver_after', new Date().toISOString())
    .order('id', { ascending: true })
    .limit(BATCH_SIZE)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!due?.length) return NextResponse.json({ sent: 0 })

  // Each person's language (profiles.language, set when they pick one in the
  // app; empty means Russian). Read apart from the main query so a database
  // without the column yet just sends Russian, as before.
  const langs = new Map<string, Lang>()
  const userIds = [...new Set(due.map((r) => first(r.notifications as NotificationRef | NotificationRef[])?.user_id).filter((id): id is string => !!id))]
  const { data: langRows } = await admin.from('profiles').select('id, language').in('id', userIds)
  for (const r of (langRows ?? []) as unknown as { id: string; language: string | null }[]) if (isLang(r.language)) langs.set(r.id, r.language)

  // The HQ notices name the attacker's clan: every attacker's clans (one per city), the one of the sector's city is used.
  const HQ_KINDS = new Set(['clan_hq_attacked', 'clan_hq_siege', 'clan_hq_fell'])
  const attackerIds = [...new Set(due.map((r) => first(r.notifications as NotificationRef | NotificationRef[])).filter((x): x is NotificationRef => !!x && HQ_KINDS.has(x.kind) && !!x.actor_id).map((x) => x.actor_id as string))]
  const clansOf = new Map<string, { name: string; city: string }[]>()
  if (attackerIds.length) {
    // clan_members is not in the generated types.
    const loose = admin as unknown as { from: (t: string) => { select: (c: string) => { in: (c: string, v: string[]) => { is: (c: string, v: null) => Promise<{ data: unknown[] | null }> } } } }
    const { data: memberRows } = await loose.from('clan_members').select('user_id, clans(name, city)').in('user_id', attackerIds).is('left_at', null)
    for (const r of (memberRows ?? []) as unknown as { user_id: string; clans: { name: string; city: string } | { name: string; city: string }[] | null }[]) {
      const c = first(r.clans)
      if (c) clansOf.set(r.user_id, [...(clansOf.get(r.user_id) ?? []), c])
    }
  }
  const attackerClan = (n: NotificationRef): string | null => {
    if (!HQ_KINDS.has(n.kind) || !n.actor_id) return null
    const list = clansOf.get(n.actor_id) ?? []
    const sectorId = String(n.payload?.territory_id ?? n.territory_id ?? '')
    const city = sectorId ? cityForSectorId(sectorId) : null
    return (list.find((c) => c.city === city) ?? list[0])?.name ?? ''
  }

  let sent = 0
  let blocked = 0
  // One batch can hold several rows for the same person — the notice goes
  // under the first of them only.
  const noticed = new Set<string>()

  for (const row of due) {
    // Claim the row first. The query above is not a lock: while one run waits on a
    // slow Telegram, the next minute's run read the same unsent row and sent it
    // again (nine copies of one message on 03.11.2026). The update only goes
    // through for a row still unsent and due, so of two runs one gets it.
    const { data: claimed } = await admin
      .from('telegram_outbox')
      .update({ deliver_after: new Date(Date.now() + CLAIM_MS).toISOString() })
      .eq('id', row.id)
      .is('sent_at', null)
      .lte('deliver_after', new Date().toISOString())
      .select('id')
    if (!claimed?.length) continue

    const notification = first(row.notifications as NotificationRef | NotificationRef[])
    if (!notification) {
      await admin.from('telegram_outbox').update({ sent_at: new Date().toISOString(), last_error: 'notification missing' }).eq('id', row.id)
      continue
    }

    // Every outbox row this one message stands for: one, or the Monday trio merged (below).
    const ids: number[] = [row.id]
    const pack: NotificationRef[] = []
    if (PACK.has(notification.kind)) {
      // The week's rating is made at :05 and the clan's chest and battle at :10 of the same hour, late on Sunday;
      // mostly they wait for 08:00 together. Where it is not night yet (a city two hours behind Batumi) each row
      // waits until :15 of that hour, so all three come due at once and leave as one message.
      const made = Date.parse(notification.created_at ?? '')
      if (Number.isFinite(made)) {
        const together = Math.floor(made / 3_600_000) * 3_600_000 + PACK_TOGETHER_MS
        if (together > Date.now()) {
          await admin.from('telegram_outbox').update({ deliver_after: new Date(together).toISOString() }).eq('id', row.id)
          continue
        }
      }
      // The same person's other rows of the trio that are due now, made within an hour of this one: claimed like
      // the row itself (only a row still unsent and due goes through), then sent together with it.
      const now = new Date().toISOString()
      const { data: sibs } = await admin
        .from('telegram_outbox')
        .select('id, notifications!inner(kind, created_at, territory_id, catch_id, user_id, actor_id, payload)')
        .eq('chat_id', row.chat_id)
        .is('sent_at', null)
        .lte('deliver_after', now)
        .neq('id', row.id)
        .in('notifications.kind', [...PACK])
      const near = (sibs ?? []).filter((r) => {
        const n = first(r.notifications as unknown as NotificationRef | NotificationRef[])
        return !!n && Number.isFinite(made) && Math.abs(Date.parse(n.created_at ?? '') - made) < 3_600_000
      })
      if (near.length) {
        const { data: got } = await admin
          .from('telegram_outbox')
          .update({ deliver_after: new Date(Date.now() + CLAIM_MS).toISOString() })
          .in('id', near.map((r) => r.id))
          .is('sent_at', null)
          .lte('deliver_after', now)
          .select('id')
        const gotIds = new Set((got ?? []).map((r) => r.id as number))
        for (const r of near) {
          if (!gotIds.has(r.id)) continue
          const n = first(r.notifications as unknown as NotificationRef | NotificationRef[])
          if (n) {
            ids.push(r.id)
            pack.push({ ...n, actor: null, owner: null })
          }
        }
      }
    }

    notification.actorClan = attackerClan(notification)
    // renderMessage is synchronous, so setting the language right before it is safe.
    setCurrentLanguage(langs.get(notification.user_id) ?? 'ru')
    const message = pack.length ? renderWeekPack([notification, ...pack]) : renderMessage(notification)

    if (!message) {
      setCurrentLanguage('ru')
      await admin.from('telegram_outbox').update({ sent_at: new Date().toISOString(), last_error: 'nothing to render' }).in('id', ids)
      continue
    }

    const owner = first(notification.owner)
    const explain = !!owner?.tg_auto_enabled_at && !owner.tg_auto_notice_at && !noticed.has(notification.user_id)
    const text = explain ? `${message.text}\n\n${tn('tg.autoOn')}` : message.text
    // Back to Russian before the first await, so nothing else in this server
    // process ever sees a language set for one message.
    setCurrentLanguage('ru')

    const send = (extra: { text: string; url: string }[]) =>
      fetch(`${TELEGRAM_API}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        body: JSON.stringify({
          chat_id: row.chat_id,
          text,
          reply_markup: {
            inline_keyboard: [
              [{ text: message.buttonLabel, web_app: { url: message.url } }],
              ...(message.moreApps ?? []).map((b) => [{ text: b.text, web_app: { url: b.url } }]),
              ...extra.map((b) => [{ text: b.text, url: b.url }]),
            ],
          },
        }),
      })
    // No answer in time, or a 504: Telegram may well have taken the message
    // (the answer is what was lost), so it is not sent again — a second copy
    // is worse than a missed notification. Recorded and left.
    const unsure = async (why: string) => {
      await admin.from('telegram_outbox').update({ sent_at: new Date().toISOString(), last_error: `not retried, may have been delivered: ${why}`.slice(0, 500) }).in('id', ids)
    }
    // A chat widget instead of the plain text, where it is switched on (lib/telegram/widgets/build.ts:
    // TG_WIDGETS / TG_WIDGETS_CHATS). The text goes as the caption, the same buttons under it. If the
    // widget can't be built or Telegram refuses it, the plain message goes out as before.
    let res: Response | null = null
    const widget = pack.length ? null : await buildWidget(admin, notification, langs.get(notification.user_id) ?? 'ru', row.chat_id).catch(() => null)
    if (widget && text.length <= 1024) {
      try {
        const wres = await fetch(`${TELEGRAM_API}/sendWidget`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
          body: JSON.stringify({
            chat_id: row.chat_id,
            html: widget.html,
            chat_data: widget.chatData,
            caption: text,
            allow_queries: widget.allowQueries,
            reply_markup: { inline_keyboard: [[{ text: message.buttonLabel, web_app: { url: message.url } }]] },
          }),
        })
        if (wres.ok) {
          await admin.from('telegram_outbox').update({ sent_at: new Date().toISOString() }).in('id', ids)
          if (explain) {
            noticed.add(notification.user_id)
            await admin.from('profiles').update({ tg_auto_notice_at: new Date().toISOString() }).eq('id', notification.user_id)
          }
          sent++
          continue
        }
        // 403 (blocked) and 429 (slow down) are the plain path's to handle; anything else falls back to text.
        if (wres.status === 403 || wres.status === 429) {
          res = wres
        } else {
          console.warn('sendWidget refused, sending text', wres.status, (await wres.text()).slice(0, 200))
        }
      } catch (e) {
        // No answer in time: the widget may have arrived — don't send a second copy as text.
        await unsure(`widget: ${e instanceof Error ? e.message : 'send failed'}`)
        continue
      }
    }
    try {
      if (!res) {
        res = await send(message.extraButtons ?? [])
        // A tg://user link can be refused (the person's privacy settings); the alert itself must still arrive.
        if (res.status === 400 && message.extraButtons?.length) res = await send([])
      }
    } catch (e) {
      await unsure(e instanceof Error ? e.message : 'send failed')
      continue
    }
    if (!res) continue
    if (res.status === 504) {
      await unsure('504 Gateway Timeout')
      continue
    }

    if (res.ok) {
      await admin.from('telegram_outbox').update({ sent_at: new Date().toISOString() }).in('id', ids)
      if (explain) {
        noticed.add(notification.user_id)
        await admin.from('profiles').update({ tg_auto_notice_at: new Date().toISOString() }).eq('id', notification.user_id)
      }
      sent++
      continue
    }

    const body = await res.text()

    // The person blocked the bot or deleted their account: no message will
    // ever reach this chat again. Switch their notifications off at the
    // source so nothing else gets queued for them, instead of discovering it
    // one failed send at a time.
    if (res.status === 403) {
      await admin
        .from('profiles')
        .update({ tg_unreachable_at: new Date().toISOString(), tg_notifications_enabled: false })
        .eq('id', notification.user_id)
      await admin.from('telegram_outbox').update({ sent_at: new Date().toISOString(), last_error: body.slice(0, 500) }).in('id', ids)
      blocked++
      continue
    }

    // Rate limited — deliberately NOT marked sent, and pushed past the
    // retry_after Telegram asked for so the next poll doesn't immediately
    // hit the same wall.
    if (res.status === 429) {
      const retryAfter = Number(JSON.parse(body)?.parameters?.retry_after ?? 60)
      await admin
        .from('telegram_outbox')
        .update({
          deliver_after: new Date(Date.now() + retryAfter * 1000).toISOString(),
          last_error: body.slice(0, 500),
        })
        .in('id', ids)
      continue
    }

    const attempts = (row.attempts ?? 0) + 1
    const givingUp = attempts >= MAX_ATTEMPTS
    await admin
      .from('telegram_outbox')
      .update({
        attempts,
        last_error: body.slice(0, 500),
        // Out of retries: mark it done so it stops being picked up, with
        // last_error left behind as the record of why it never arrived.
        ...(givingUp ? { sent_at: new Date().toISOString() } : {}),
      })
      .in('id', ids)
  }

  setCurrentLanguage('ru')
  return NextResponse.json({ sent, blocked })
}

export const GET = withErrorReport('telegram/send-notifications', handleGET)

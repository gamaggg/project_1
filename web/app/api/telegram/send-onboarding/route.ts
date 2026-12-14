import { NextResponse } from 'next/server'
import { isCronRequest } from '@/lib/cronAuth'
import { SITE_URL } from '@/lib/site'
import { createAdminClient } from '@/lib/supabase/admin'
import { withErrorReport } from '@/lib/serverErrors'
import { isLang, translate, type Lang, type TKey, type TVars } from '@/lib/i18n/core'
import { ru } from '@/lib/i18n/ru'

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const TELEGRAM_API = `https://api.telegram.org/bot${BOT_TOKEN}`

// The onboarding chain — Telegram nudges until the first catch (see
// onboarding_due for who gets which step and when: 10:00–21:00 city time,
// at most one a day, each step once, stopping at the first catch or /stop).
// Polled by pg_cron every 15 minutes (switched on in the release migration).

type Due = { chat_id: number; user_id: string | null; step: string; city: string | null; name: string | null; data: Record<string, unknown> | null }

// In the person's language (14.12.2026): the one picked in the app (profiles.language); a chat with no account yet
// (start_day1/4) reads Russian — the bot does not keep Telegram's language for those.
const L = (lang: Lang, key: string, vars?: TVars) => translate(lang, key as TKey, vars)

// The species arrives under its Russian name (catches.species): the dictionary key is found by that name.
const SPECIES_KEY = new Map(Object.entries(ru.species as Record<string, string>).map(([k, v]) => [v.toLowerCase().replace(/ё/g, 'е'), k]))
function speciesIn(lang: Lang, name: string): string {
  const k = SPECIES_KEY.get(name.toLowerCase().replace(/ё/g, 'е'))
  return lang === 'ru' || !k ? name : L(lang, `species.${k}`)
}

function text(d: Due, lang: Lang): string {
  const city = d.city ?? 'batumi'
  const cityInKey = `recap.cityIn.${city}`
  const cityIn = L(lang, cityInKey) === cityInKey ? L(lang, 'recap.cityIn.batumi') : L(lang, cityInKey)
  const hi = d.name ? `${d.name}, ` : ''
  const data = d.data ?? {}
  const catches = (n: number) => `${n} ${L(lang, 'plural.catch', { count: n })}`
  switch (d.step) {
    case 'new_2h':
    case 'new_day3': {
      const free = Number(data.free ?? 0)
      const sector = data.sector ? String(data.sector) : null
      const n = Number(data.sector_catches ?? 0)
      // «Задание новичка»: the first catch within 7 days of signing up pays triple and brings a shield.
      const until = data.until ? String(data.until) : null
      return [
        d.step === 'new_day3' ? L(lang, 'bot.nudgeDay3', { hi, until: until ?? L(lang, 'bot.nudgeWeekEnd') }) : L(lang, 'bot.nudgeNew2h', { hi, cityIn, free }),
        d.step === 'new_day3' ? L(lang, 'bot.nudgeFree', { cityIn, free }) : null,
        sector ? L(lang, 'bot.nudgeHot', { sector, catches: catches(n) }) : null,
        d.step === 'new_2h' && until ? L(lang, 'bot.nudgeTask', { until }) : null,
        L(lang, 'bot.nudgePhoto'),
      ]
        .filter(Boolean)
        .join('\n\n')
    }
    case 'new_day6': {
      const until = data.until ? String(data.until) : null
      return L(lang, 'bot.nudgeDay6', { hi, until: until ? L(lang, 'bot.nudgeDay6Until', { until }) : '' })
    }
    case 'new_friday':
      return L(lang, 'bot.nudgeFriday')
    case 'new_day7':
    case 'old_friday': {
      const n = Number(data.catches ?? 0)
      const best = data.best_species && data.best_cm ? L(lang, 'bot.nudgeBest', { species: speciesIn(lang, String(data.best_species)), cm: String(data.best_cm) }) : ''
      const lead = d.step === 'old_friday' ? L(lang, 'bot.nudgeWeekend') : L(lang, 'bot.nudgeWeekIn', { cityIn })
      return L(lang, 'bot.nudgeWeek', { lead, cityIn, catches: catches(n), best })
    }
    case 'new_day14':
      return L(lang, 'bot.nudgeDay14')
    case 'start_day1':
      return L(lang, 'bot.nudgeStart1')
    case 'start_day4':
      return L(lang, 'bot.nudgeStart4')
    default:
      return ''
  }
}

async function handleGET(req: Request) {
  if (!isCronRequest(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('onboarding_due', { p_limit: 100 })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const due = (data ?? []) as Due[]

  // Each person's language (profiles.language; empty = Russian), read apart like the other bot routes.
  const langs = new Map<string, Lang>()
  const ids = [...new Set(due.map((d) => d.user_id).filter((id): id is string => !!id))]
  if (ids.length) {
    const { data: rows } = await admin.from('profiles').select('id, language').in('id', ids)
    for (const r of (rows ?? []) as unknown as { id: string; language: string | null }[]) if (isLang(r.language)) langs.set(r.id, r.language)
  }

  let sent = 0
  let blocked = 0
  for (const d of due) {
    const lang: Lang = (d.user_id && langs.get(d.user_id)) || 'ru'
    const body = text(d, lang)
    if (!body) continue
    const res = await fetch(`${TELEGRAM_API}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: d.chat_id,
        text: body,
        reply_markup: { inline_keyboard: [[{ text: L(lang, 'bot.openBtn'), web_app: { url: SITE_URL } }]] },
      }),
    })
    if (res.status === 429) break // rate limited: the rest go next poll
    // Recorded even when undeliverable, so a step is never retried forever.
    await admin.from('onboarding_messages').upsert({ chat_id: d.chat_id, step: d.step, user_id: d.user_id }, { onConflict: 'chat_id,step', ignoreDuplicates: true })
    if (res.ok) {
      sent++
    } else if (res.status === 403) {
      // Blocked the bot: no message will reach this chat again.
      blocked++
      if (d.user_id) {
        await admin.from('profiles').update({ tg_unreachable_at: new Date().toISOString(), tg_notifications_enabled: false }).eq('id', d.user_id)
      } else {
        await admin.from('telegram_bot_starts').update({ stopped_at: new Date().toISOString() }).eq('chat_id', d.chat_id)
      }
    }
  }
  return NextResponse.json({ due: due.length, sent, blocked })
}

export const GET = withErrorReport('telegram/send-onboarding', handleGET)

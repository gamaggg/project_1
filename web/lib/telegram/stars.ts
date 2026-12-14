import { createAdminClient } from '@/lib/supabase/admin'
import { TRANSLATION_READY, isLang, langFromLocale, translate, type Lang, type TKey, type TVars } from '@/lib/i18n/core'

// Purchases for Telegram Stars (25.11.2026, supabase-drafts/economy-24-11/11): coins, keys (free secret box openings)
// and three sector skins sold only for Stars. The app asks for an order (stars_order_create, under the player), the
// server turns it into a Telegram invoice (currency XTR, no payment provider), Telegram asks the bot «may I?»
// (pre_checkout_query → stars_precheck) and then tells it the payment went through (successful_payment →
// stars_fulfill, once per order). The invoice payload is just the order id.

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const TELEGRAM_API = `https://api.telegram.org/bot${BOT_TOKEN}`

export type StarsOrder = {
  order_id: string
  product_id: string
  kind: 'coins' | 'keys' | 'item' | 'kit'
  amount: number
  item_id: string | null
  item_name: string | null
  stars: number
}

// The buyer's language (14.12.2026): the payment sheet, its refusals and the bot's thanks are in it. Russian stays
// word for word as before (the shop's own names from the database); English and Georgian name the thing from the
// dictionaries by its id, falling back to the stored name.
const L = (lang: Lang, key: string, vars?: TVars) => translate(lang, key as TKey, vars)

function thingName(lang: Lang, id: string | null, stored: string | null): string | null {
  if (lang === 'ru' || !id) return stored
  if (id === 'kit_ny') return L(lang, 'ny.kitTitle')
  const kit = /^kit_gl_([a-z]+)$/.exec(id)
  if (kit) {
    const bg = thingName(lang, `bg_gl_${kit[1]}`, null)
    return bg ? L(lang, 'shop.kitName', { name: bg }) : stored
  }
  for (const ns of ['heroBg', 'skin', 'shopFrame', 'nameStyle']) {
    const key = `${ns}.${id.replace(/-/g, '_')}`
    const out = L(lang, key)
    if (out !== key) return out
  }
  return stored
}

const coinsText = (lang: Lang, n: number) => L(lang, 'stars.invCoins', { count: n, n: n.toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU') })

// What the purchase is called on Telegram's payment sheet (title ≤ 32, description ≤ 255 characters).
export function invoiceText(o: StarsOrder, lang: Lang): { title: string; description: string } {
  if (o.kind === 'coins') {
    const coins = coinsText(lang, o.amount)
    return { title: coins, description: L(lang, 'stars.invCoinsDesc', { coins }) }
  }
  if (o.kind === 'keys') {
    const keys = L(lang, 'stars.invKeys', { count: o.amount })
    return { title: keys, description: L(lang, 'stars.invKeysDesc', { keys }) }
  }
  const name = thingName(lang, o.item_id, o.item_name)
  // 25.11.2026: the paid live backgrounds, their frames and name styles, and the kits of the three (item_name is the
  // shop's own name of the thing, e.g. «Рамка «Сияние»» or «Комплект «Северное сияние»»).
  if (o.kind === 'kit') {
    const kit = name ?? L(lang, 'stars.invKit')
    return { title: kit.slice(0, 32), description: L(lang, 'stars.invKitDesc', { name: kit }) }
  }
  if (o.item_id && !o.item_id.startsWith('skin_')) {
    const what = L(lang, o.item_id.startsWith('bg_') ? 'stars.invBg' : o.item_id.startsWith('frame_') ? 'stars.invFrame' : 'stars.invName')
    return { title: (name ?? what).slice(0, 32), description: L(lang, 'stars.invItemDesc', { what, name: name ?? '' }) }
  }
  return {
    title: L(lang, 'stars.invSkin', { name: name ?? L(lang, 'stars.invSkinAny') }).slice(0, 32),
    description: L(lang, 'stars.invSkinDesc', { name: name ?? '' }),
  }
}

// The order's buyer reads this language: the one picked in the app (profiles.language), else Telegram's own.
async function orderLang(orderId: string, locale?: string): Promise<Lang> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const { data: order } = await db.from('stars_orders').select('user_id').eq('id', orderId).maybeSingle()
  if (order?.user_id) {
    const { data: p } = await db.from('profiles').select('language').eq('id', order.user_id).maybeSingle()
    if (isLang(p?.language)) return p.language
  }
  return TRANSLATION_READY ? langFromLocale(locale) : 'ru'
}

async function tg(method: string, body: Record<string, unknown>) {
  const res = await fetch(`${TELEGRAM_API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return (await res.json().catch(() => null)) as { ok: boolean; result?: unknown; description?: string } | null
}

// An invoice link for an order: Telegram shows it over the Mini App (WebApp.openInvoice).
export async function createStarsInvoice(order: StarsOrder, lang: Lang = 'ru'): Promise<string> {
  const { title, description } = invoiceText(order, lang)
  const r = await tg('createInvoiceLink', {
    title,
    description,
    payload: order.order_id,
    // Stars need no payment provider: an empty token and the XTR currency, one price line.
    provider_token: '',
    currency: 'XTR',
    prices: [{ label: title, amount: order.stars }],
  })
  if (!r?.ok || typeof r.result !== 'string') throw new Error(`createInvoiceLink: ${r?.description ?? 'no answer'}`)
  return r.result
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The player's reason when Telegram is told «no» (shown on the payment sheet).
const PRECHECK_KEY: Record<string, string> = { order: 'preOrder', amount: 'preAmount', product: 'preProduct', blocked: 'preBlocked', owned: 'preOwned' }

type PreCheckout = { id: string; currency: string; total_amount: number; invoice_payload: string; from?: { language_code?: string } }

// Telegram asks before taking the Stars; it must hear back within 10 seconds.
export async function answerStarsPreCheckout(q: PreCheckout) {
  let verdict = 'order'
  if (q.currency === 'XTR' && UUID.test(q.invoice_payload)) {
    const { data, error } = await (createAdminClient().rpc as unknown as Rpc)('stars_precheck', { p_order: q.invoice_payload, p_amount: q.total_amount })
    verdict = error ? 'error' : String(data)
  }
  const ok = verdict === 'ok'
  const lang = ok ? 'ru' : UUID.test(q.invoice_payload) ? await orderLang(q.invoice_payload, q.from?.language_code).catch(() => 'ru' as Lang) : 'ru'
  await tg('answerPreCheckoutQuery', {
    pre_checkout_query_id: q.id,
    ok,
    ...(ok ? {} : { error_message: L(lang, `stars.${PRECHECK_KEY[verdict] ?? 'preError'}`) }),
  })
}

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>

type SuccessfulPayment = {
  currency: string
  total_amount: number
  invoice_payload: string
  telegram_payment_charge_id: string
  provider_payment_charge_id?: string
}

// The payment went through: give the purchase (once — a repeat of the same update finds the order paid) and say so in
// the chat. A database failure throws, so the webhook answers 500 and Telegram sends the update again.
export async function fulfillStarsPayment(chatId: number, payerId: number | undefined, p: SuccessfulPayment, locale?: string) {
  if (p.currency !== 'XTR' || !UUID.test(p.invoice_payload)) return
  const { data, error } = await (createAdminClient().rpc as unknown as Rpc)('stars_fulfill', {
    p_order: p.invoice_payload,
    p_amount: p.total_amount,
    p_charge_id: p.telegram_payment_charge_id,
    p_provider_charge_id: p.provider_payment_charge_id ?? null,
    p_payer: payerId ?? null,
  })
  if (error) throw new Error(`stars_fulfill: ${error.message}`)
  const r = data as { already: boolean; kind: string; amount: number; item_id: string | null }
  if (r.already) return
  const lang = await orderLang(p.invoice_payload, locale).catch(() => 'ru' as Lang)
  const what =
    r.kind === 'coins'
      ? L(lang, 'stars.thanksCoins', { coins: coinsText(lang, r.amount) })
      : r.kind === 'keys'
        ? L(lang, 'stars.thanksKeys', { n: r.amount })
        : r.kind === 'kit' || (r.item_id && !r.item_id.startsWith('skin_'))
          ? L(lang, 'stars.thanksItem')
          : L(lang, 'stars.thanksSkin')
  await tg('sendMessage', { chat_id: chatId, text: L(lang, 'stars.thanks', { what }) })
  // The owner is told about every sale (25.11.2026): who, when, what, how many Stars, and the running total.
  await notifyOwnerOfSale(p.invoice_payload)
}

// The owner's message in the bot for a paid order: the buyer, the time, the thing, its Stars, and what all the sales add up to
// (the Stars the buyers paid; what reaches the bot's balance after Telegram's own cut is shown in Telegram). Never throws:
// the purchase is already given, a failed message must not turn the payment into an error.
async function notifyOwnerOfSale(orderId: string) {
  try {
    // The tables are not in the generated types, so the client is used loosely.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = createAdminClient() as any
    const { data: order } = await db.from('stars_orders').select('user_id, product_id, stars, paid_at').eq('id', orderId).single()
    if (!order) return
    const { data: product } = await db.from('stars_products').select('kind, amount, item_id, title').eq('id', order.product_id).single()
    let label = order.product_id as string
    if (product) {
      if (product.kind === 'coins') label = `${Number(product.amount).toLocaleString('ru-RU')} монет`
      else if (product.kind === 'keys') label = `${product.amount} ${product.amount === 1 ? 'ключ' : product.amount < 5 ? 'ключа' : 'ключей'}`
      else if (product.title) label = product.title
      else if (product.item_id) {
        const { data: item } = await db.from('shop_items').select('name').eq('id', product.item_id).single()
        label = item?.name ?? product.item_id
      }
    }
    const { data: buyer } = await db.from('profiles').select('display_name, public_id').eq('id', order.user_id).single()
    const { data: paid } = await db.from('stars_orders').select('stars, paid_at').eq('status', 'paid').limit(100000)
    const rows = (paid ?? []) as { stars: number; paid_at: string | null }[]
    const zone = 'Asia/Tbilisi'
    const dayOf = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: zone })
    const today = dayOf(new Date().toISOString())
    const total = rows.reduce((n, r) => n + r.stars, 0)
    const todaySum = rows.filter((r) => r.paid_at && dayOf(r.paid_at) === today).reduce((n, r) => n + r.stars, 0)
    const when = new Date(order.paid_at ?? Date.now()).toLocaleString('ru-RU', { timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    const text = [
      '⭐ Покупка за Звёзды',
      `Что: ${label}`,
      `Сумма: ${order.stars} ⭐`,
      `Кто: ${buyer?.display_name ?? 'игрок'}${buyer?.public_id ? ` (ID ${buyer.public_id})` : ''}`,
      `Когда: ${when} (Тбилиси)`,
      '',
      `Всего заработано: ${total.toLocaleString('ru-RU')} ⭐ за ${rows.length} ${rows.length === 1 ? 'покупку' : rows.length < 5 ? 'покупки' : 'покупок'}`,
      `Сегодня: ${todaySum.toLocaleString('ru-RU')} ⭐`,
    ].join('\n')
    const { data: admins } = await db.from('profiles').select('telegram_id').eq('is_super_admin', true).not('telegram_id', 'is', null)
    for (const a of (admins ?? []) as { telegram_id: number }[]) await tg('sendMessage', { chat_id: a.telegram_id, text })
  } catch (e) {
    console.error('notifyOwnerOfSale failed', e)
  }
}

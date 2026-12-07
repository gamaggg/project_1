// Розыгрыш «Первый улов 2027» (07.12.2026, правила: tools/social-week/GIVEAWAY-2027.md). Всё новогоднее: после
// NY_END чипа нет, файл уходит вместе с остальным праздником.
// Билет = улов 1–7 января 2027 по местному времени города игрока. Считает база (ny_giveaway_state,
// supabase-drafts/ny-giveaway-2027/01_giveaway.sql) тем же отбором, что и запрос жребия. Здесь только то, что
// экрану нужно без базы: фаза по часам, таймеры, шанс по числу билетов участников.
import { NY_END } from '@/lib/newYear'

export const GIVEAWAY_FIRST_DAY = '2027-01-01'
export const GIVEAWAY_LAST_DAY = '2027-01-07'
export const GIVEAWAY_WINNERS = 3
export const GIVEAWAY_PRIZE_COINS = 1000

export type GiveawayPhase = 'before' | 'live' | 'drawing' | 'results' | 'over'

// Итоги: фото улова, ник и сколько билетов было у победителя; mine — это мой улов.
export type GiveawayWinner = { place: number; catchId: number; photoUrl: string; name: string; tickets: number; mine: boolean }
export type GiveawayState = {
  eligible: boolean
  myTickets: number
  participants: number
  totalTickets: number
  // Билеты каждого участника, без имён (для шанса).
  counts: number[]
  winners: GiveawayWinner[]
  amIWinner: boolean
}

// Полночь даты `day` ('YYYY-MM-DD') в часовом поясе `tz`, как момент времени (мс).
export function zonedMidnight(day: string, tz: string): number {
  const guess = Date.parse(`${day}T00:00:00Z`)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
    .formatToParts(new Date(guess))
    .reduce<Record<string, string>>((o, p) => ((o[p.type] = p.value), o), {})
  const asLocal = Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`)
  return guess - (asLocal - guess)
}

export const giveawayStart = (tz: string) => zonedMidnight(GIVEAWAY_FIRST_DAY, tz)
export const giveawayEnd = (tz: string) => zonedMidnight('2027-01-08', tz)
// Чип у монет и стикер на карте исчезают у всех в конце 10 января по времени города (владелец 07.12.2026: двух дней
// после итогов хватит, чтобы их посмотреть).
export const giveawayHideAt = (tz: string) => zonedMidnight('2027-01-11', tz)

// Фаза по часам: итоги — когда база отдала победителей; с 11 января (и после конца праздника) розыгрыша на экране нет.
export function giveawayPhase(now: number, tz: string, hasWinners: boolean): GiveawayPhase {
  if (now >= NY_END || now >= giveawayHideAt(tz)) return 'over'
  if (hasWinners) return 'results'
  if (now < giveawayStart(tz)) return 'before'
  if (now < giveawayEnd(tz)) return 'live'
  return 'drawing'
}

// Шанс выиграть (0…1). Жребий (GIVEAWAY-2027.md, без секретного слова с 07.12.2026) даёт каждому билету случайное
// число, берёт у рыбака лучший билет и выбирает 3 лучших: это то же самое, что вытянуть билет из общей кучи, убрать
// все билеты его хозяина и тянуть снова — так и считаем, точно, до трёх тяжей.
export function winChance(counts: number[], mine: number): number {
  if (mine <= 0) return 0
  const others = [...counts]
  const at = others.indexOf(mine)
  if (at >= 0) others.splice(at, 1)
  if (others.length < GIVEAWAY_WINNERS) return 1
  const total = mine + others.reduce((s, n) => s + n, 0)
  let p = mine / total
  for (let j = 0; j < others.length; j++) {
    const a = others[j]
    const rest1 = total - a
    p += (a / total) * (mine / rest1)
    for (let l = 0; l < others.length; l++) {
      if (l === j) continue
      const b = others[l]
      p += (a / total) * (b / rest1) * (mine / (rest1 - b))
    }
  }
  return Math.min(1, p)
}

// Часы до момента: [дни, часы, минуты].
export function splitLeft(ms: number): [number, number, number] {
  const left = Math.max(0, ms)
  return [Math.floor(left / 86_400_000), Math.floor(left / 3_600_000) % 24, Math.floor(left / 60_000) % 60]
}

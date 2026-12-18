import { tn, tnd } from '@/lib/i18n/runtime'
import { CITIES, type CityId } from '@/lib/data/city'
import { fmtKm, monthText } from '@/lib/voyage/text'

// Уведомления Кругосветки (supabase-drafts/voyage/01_voyage.sql, _clan_notify): одни и те же слова в «Активности»
// и в Telegram. Ссылка ведёт в «Битву кланов» сразу на глобус (?race=1&voyage=1).
export const VOYAGE_KINDS = ['clan_voyage_country', 'clan_voyage_lap', 'clan_voyage_month', 'clan_voyage_meet', 'clan_voyage_visit', 'clan_voyage_overtake', 'clan_voyage_overtaken'] as const
export const isVoyageKind = (k: string) => (VOYAGE_KINDS as readonly string[]).includes(k)

const city = (id: unknown) => (typeof id === 'string' && id in CITIES ? CITIES[id as CityId].name : '')
const country = (id: string) => tnd(`country.${id}`)

export function voyageNoticeText(kind: string, p: Record<string, unknown>): string | null {
  const clan = String(p.clan_name ?? '')
  const other = String(p.other ?? '')
  const num = (k: string) => Number(p[k] ?? 0)
  if (!clan) return null
  switch (kind) {
    case 'clan_voyage_country': {
      const list = ((p.countries as string[] | undefined) ?? []).map(country)
      if (!list.length) return null
      return list.length === 1
        ? tn('voyage.nCountry', { clan, country: list[0], trophies: num('trophies') })
        : tn('voyage.nCountries', { clan, n: list.length, list: list.join(', '), trophies: num('trophies') })
    }
    case 'clan_voyage_lap':
      return tn('voyage.nLap', { clan, trophies: num('trophies') })
    case 'clan_voyage_month': {
      const m = typeof p.month === 'string' ? Number(p.month.slice(5, 7)) - 1 : new Date().getMonth()
      const trophies = num('trophies')
      const prize = trophies > 0 ? tn('voyage.nMonthPrize', { trophies }) + (num('group_place') === 1 ? tn('voyage.nMonthFrame') : '') : ''
      return tn('voyage.nMonth', { month: monthText(m, 'monthsIn'), clan, km: fmtKm(num('km')), place: num('group_place'), prize })
    }
    case 'clan_voyage_meet':
      return tn('voyage.nMeet', { clan, other, city: city(p.city) })
    case 'clan_voyage_visit':
      return tn('voyage.nVisit', { other, city: city(p.city) })
    case 'clan_voyage_overtake':
      return tn('voyage.nOvertake', { clan, other })
    case 'clan_voyage_overtaken':
      return tn('voyage.nOvertaken', { clan, other })
  }
  return null
}

import type { CityInfo } from '@/lib/data/city'
import { hasDict, translate, type Lang, type TKey } from '@/lib/i18n/core'

// City search shared by the profile's «Город» screen and registration (11.12.2026): a city's name and its
// country, in Russian and in Latin letters (a phone keeps only its own language's dictionary, so «baku» is found
// by transliterating «Баку»), plus English and Georgian when that dictionary is loaded. Not the water (owner).

const LANGS: Lang[] = ['ru', 'en', 'ka']

const LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e',
  ю: 'yu', я: 'ya',
}

export function normQuery(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е').replace(/[\s\-/.,«»"'’]+/g, ' ').trim()
}

function latin(s: string): string {
  return s.replace(/[а-я]/g, (ch) => LATIN[ch] ?? ch)
}

// Everything a city can be found by, in every language, normalised once.
export function cityHaystack(c: CityInfo): string {
  const parts: string[] = []
  for (const l of LANGS) {
    if (!hasDict(l)) continue
    parts.push(translate(l, `city.${c.id}Name` as TKey), translate(l, `country.${c.country}` as TKey))
  }
  const text = normQuery(parts.join(' | '))
  return `${text} | ${latin(text)}`
}

// Does a normalised query (normQuery) match a city's haystack: every word somewhere in it.
export function cityMatches(haystack: string, q: string): boolean {
  return q.split(' ').every((w) => haystack.includes(w))
}

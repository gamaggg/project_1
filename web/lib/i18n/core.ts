import { ru } from '@/lib/i18n/ru'

// Russian for everyone until the whole app is translated (BIG_UPDATE item
// 11, decided 06.10): most screens were still Russian in code, so following an
// English or Georgian Telegram would mix translated new screens with the
// Russian rest. Flip this on together with the full translation. (It lives
// here, not in index.tsx, so the Telegram routes can read it too.)
export const TRANSLATION_READY = true

export type Lang = 'ru' | 'en' | 'ka'

export const LANGS: { id: Lang; name: string }[] = [
  { id: 'ru', name: 'Русский' },
  { id: 'en', name: 'English' },
  { id: 'ka', name: 'ქართული' },
]

// A plural entry: the form is picked by Intl.PluralRules for the language —
// Russian needs one/few/many (1 улов, 2 улова, 5 уловов), English and
// Georgian only one/other.
export type PluralForms = { one: string; few?: string; many?: string; other: string }

// en and ka must have exactly the keys ru has, with any string (or plural)
// in place of ru's — so a key added to ru and forgotten in a translation is
// a type error, not a blank on screen.
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : T[K] extends PluralForms ? PluralForms : Shape<T[K]> }
export type Dict = Shape<typeof ru>

type Leaf = string | PluralForms
type Paths<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends Leaf ? `${P}${K}` : Paths<T[K], `${P}${K}.`>
}[keyof T & string]
export type TKey = Paths<Dict>

export type TVars = Record<string, string | number>

// Russian is always here. English and Georgian (with the clan update's texts, ~0.5 MB of
// source, Georgian at 3 bytes a letter) are not in the phone's startup code (03.12.2026):
// most players read Russian, so the app fetches the other dictionary only for whoever
// reads it (loadDict, called by I18nProvider before it switches). The server — Telegram
// messages, pictures, the landing pages — writes in every language, so it has them all at
// once: `typeof window` is replaced at build time, and the client build drops this branch
// together with the two requires.
const DICTS: Partial<Record<Lang, Dict>> = { ru }
if (typeof window === 'undefined') {
  /* eslint-disable @typescript-eslint/no-require-imports */
  DICTS.en = (require('@/lib/i18n/en') as typeof import('@/lib/i18n/en')).en
  DICTS.ka = (require('@/lib/i18n/ka') as typeof import('@/lib/i18n/ka')).ka
  /* eslint-enable @typescript-eslint/no-require-imports */
}

export function hasDict(lang: Lang): boolean {
  return DICTS[lang] !== undefined
}

// Fetches the dictionary of `lang` (a chunk of its own) and keeps it. Russian is always there.
export async function loadDict(lang: Lang): Promise<void> {
  if (DICTS[lang]) return
  if (lang === 'en') DICTS.en = (await import('@/lib/i18n/en')).en
  else if (lang === 'ka') DICTS.ka = (await import('@/lib/i18n/ka')).ka
}

export function isLang(value: unknown): value is Lang {
  return value === 'ru' || value === 'en' || value === 'ka'
}

// Telegram's language_code / navigator.language → one of ours. Anything that
// isn't English or Georgian reads Russian: the audience is Russian-speaking
// unless it says otherwise.
export function langFromLocale(locale: string | null | undefined): Lang {
  const code = (locale ?? '').toLowerCase().slice(0, 2)
  if (code === 'ka') return 'ka'
  if (code === 'en') return 'en'
  return 'ru'
}

function lookup(dict: Dict, key: string): Leaf | undefined {
  let node: unknown = dict
  for (const part of key.split('.')) {
    if (node == null || typeof node !== 'object') return undefined
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === 'string' || (node && typeof node === 'object' && 'other' in node) ? (node as Leaf) : undefined
}

const pluralRules = new Map<Lang, Intl.PluralRules>()
function pluralForm(lang: Lang, forms: PluralForms, count: number): string {
  let rules = pluralRules.get(lang)
  if (!rules) {
    rules = new Intl.PluralRules(lang)
    pluralRules.set(lang, rules)
  }
  const category = rules.select(count) as keyof PluralForms
  return forms[category] ?? forms.other
}

// t('slots.spinsLeft', { count: 2 }) — `{name}` placeholders are filled from
// vars; a plural entry needs vars.count. A key missing in the language
// falls back to Russian, then to the key itself.
export function translate(lang: Lang, key: TKey, vars?: TVars): string {
  const dict = DICTS[lang]
  const leaf = (dict ? lookup(dict, key) : undefined) ?? lookup(ru, key)
  if (leaf === undefined) return key
  const text = typeof leaf === 'string' ? leaf : pluralForm(lang, leaf, Number(vars?.count ?? 0))
  const out = vars ? text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match)) : text
  return lang === 'ru' ? typo(out) : out
}

// Russian typography: a one-to-three-letter preposition or conjunction never
// ends a line («в / городе», «и / участок»), a dash never starts one, and a
// number stays with its unit — each is glued to what follows (or, for the dash,
// precedes) with a no-break space.
const NBSP = '\u00A0'
const GLUE = /(?<![\p{L}\p{N}])(в|во|и|к|ко|о|об|с|со|у|а|но|да|на|по|за|от|до|из|не|ни|бы|ли|же|для|при|про|над|под|без)[ ](?=[\p{L}\p{N}«"(])/giu
const UNIT = /(\d)[ ](?=(?:м|км|кг|г|см|мм|ч|мин|сек|дн|шт|%|₽)(?![\p{L}]))/gu
export function typo(text: string): string {
  if (!text.includes(' ')) return text
  return text
    .replace(GLUE, `$1${NBSP}`)
    .replace(/(\S)[ ](—|–)[ ]/g, `$1${NBSP}$2 `)
    .replace(UNIT, `$1${NBSP}`)
}

import type { Database } from '@/lib/types'
import { CITIES, type CityId } from '@/lib/data/city'
import { currentLanguage, labels, tnd } from '@/lib/i18n/runtime'
import { ru } from '@/lib/i18n/ru'

// Species (now 60 total across both cities) live in the `species` table
// (public, read-only for clients) — not hardcoded here. See DECISIONS.md.
// Batumi's sea sectors split species by water type (marine/freshwater);
// Moscow has no sea, so its species split by feeding behavior instead
// (predator/peaceful) — the two category pairs never mix on one city's map.
export type SpeciesCategory = 'marine' | 'freshwater' | 'predator' | 'peaceful'

export const CATEGORY_LABEL = labels('category', ['marine', 'freshwater', 'predator', 'peaceful'] as const)

// One gradient per category (not per species — 57 individual gradients isn't
// worth maintaining) for the catch-photo placeholder.
export const CATEGORY_GRADIENT: Record<SpeciesCategory, string> = {
  marine: 'linear-gradient(160deg,#123044,#0B4C63 45%,#0A6B7C 75%,#063A48)',
  freshwater: 'linear-gradient(160deg,#0E3B36,#146050 45%,#1E8067 75%,#0B4038)',
  predator: 'linear-gradient(160deg,#3B1410,#7A2210 45%,#A8380F 75%,#4A1608)',
  peaceful: 'linear-gradient(160deg,#123018,#1F5C2C 45%,#2E8541 75%,#0E401A)',
}

// Which pair of categories a city's species/catches split into — drives the
// filter chips in ConfirmScreen.
// The species table is one list for every city; a city plays a slice of it:
//  - Batumi and Sochi: the marine and freshwater species (the Black Sea and its rivers);
//  - Tbilisi: Batumi's freshwater species only (a river and lake city, no sea);
//  - Moscow: the predator / peaceful species of Moscow's rivers and ponds (keys *_msk);
//  - Saint Petersburg: all of Moscow's, plus the Gulf of Finland and Neva Bay species (keys *_spb).
// Moscow's own list must not show the Gulf species, so those keys are told apart by suffix.
export const CATEGORIES_BY_CITY: Record<CityId, SpeciesCategory[]> = {
  batumi: ['marine', 'freshwater'],
  sochi: ['marine', 'freshwater'],
  tbilisi: ['freshwater'],
  moscow: ['predator', 'peaceful'],
  spb: ['predator', 'peaceful'],
  // Kazan and Nizhny Novgorod play Moscow's list, «Варна/Бургас» and Anapa the Black Sea one.
  kazan: ['predator', 'peaceful'],
  nnov: ['predator', 'peaceful'],
  varna: ['marine', 'freshwater'],
  anapa: ['marine', 'freshwater'],
  // Kyiv like Moscow, Odesa like the Black Sea cities, «Ереван/Севан» like Tbilisi.
  kyiv: ['predator', 'peaceful'],
  odesa: ['marine', 'freshwater'],
  yerevan: ['freshwater'],
  // Krasnodar like Moscow (plus its own *_krd rows), Baku like Batumi (the Caspian and its rivers),
  // Ganja and Qusar like Tbilisi; the Azerbaijani cities pick their fish from OWN_SPECIES below.
  krasnodar: ['predator', 'peaceful'],
  baku: ['marine', 'freshwater'],
  ganja: ['freshwater'],
  qusar: ['freshwater'],
}

// Species rows that belong to one city only, told apart by the suffix of the key: *_spb (the Gulf of
// Finland, Saint Petersburg), *_krd (the Kuban fish, Krasnodar), *_az (Azerbaijan's rivers) and *_csp
// (the Caspian Sea). Another city's list never shows them.
const LOCAL_SUFFIX = /_(spb|krd|az|csp)$/
const OWN_SUFFIX: Partial<Record<CityId, string>> = { spb: '_spb', krasnodar: '_krd' }

// Cities that play an exact list of rows instead of «every row of their categories»: the Azerbaijani
// ones (09.12.2026). Fish there that the other cities also have (sazan, sudak, okun…) are the same
// rows; the Caspian and Kura fish are their own *_az / *_csp rows. No sturgeon: banned in Azerbaijan.
const AZ_RIVER = ['sazan', 'sudak', 'som', 'leshch_az', 'zherekh_az', 'chekhon_az', 'usach', 'golavl', 'khramulya_az', 'shemaya_az', 'karas', 'karp', 'amur', 'tolstolobik', 'shchuka', 'okun']
const OWN_SPECIES: Partial<Record<CityId, string[]>> = {
  baku: ['kefal', 'morskoy_bychok', 'kutum_csp', 'vobla_csp', 'kaspiyskaya_selyd_csp', ...AZ_RIVER],
  ganja: [...AZ_RIVER, 'kutum_az', 'vobla_az'],
  qusar: [...AZ_RIVER, 'kutum_az', 'vobla_az', 'rechnaya_forel'],
}
const cityIds = Object.keys(CITIES) as CityId[]

// One fish, whatever the city: Moscow's and Petersburg's rows of a fish the
// southern cities also have (okun_msk, kumzha_spb) are the same fish as the
// base row (okun, kumzha) — only their category pair differs. The player's
// species statistics and the drawn pictures go by this key.
export function speciesBaseKey(key: string): string {
  return key.replace(/_(msk|spb|krd|az|csp)$/, '')
}

// The species a city offers (the catch form, the diary, the collection).
export function speciesOfCity<T extends { key: string; category: SpeciesCategory | string }>(all: readonly T[], city: CityId): T[] {
  const own = OWN_SPECIES[city]
  if (own) return all.filter((s) => own.includes(s.key))
  const categories = CATEGORIES_BY_CITY[city] as string[]
  const suffix = OWN_SUFFIX[city]
  return all.filter((s) => categories.includes(s.category) && (!LOCAL_SUFFIX.test(s.key) || (suffix !== undefined && s.key.endsWith(suffix))))
}

// Starting category shown when the catch form opens — Batumi can infer it
// from the sector's kind (sea -> marine), Moscow's kinds are all freshwater
// water bodies so predator/peaceful isn't derivable from kind at all; defaults
// to predator there since that's the more commonly targeted catch.
export function categoryForKind(kind: Database['public']['Enums']['territory_kind'], city: CityId): SpeciesCategory {
  if (CITIES[city].theme === 'fresh') return 'predator'
  return kind === 'sea' ? 'marine' : 'freshwater'
}

// The base methods — also the «Всеядный» target (achievements.ts; the database's
// _sync_achievements_for_user counts 5), so the winter ones below never raise it.
export const METHODS = ['Спиннинг', 'Донная снасть', 'Поплавочная удочка', 'Нахлыст', 'Тенкара']

// Ice fishing (added 03.12.2026): only the fresh-water cities, the sea ones don't freeze.
const WINTER_METHODS = ['Зимняя мормышка', 'Зимняя поплавочная удочка', 'Жерлицы', 'Блеснение со льда']
const WINTER_BAITS = ['Мормышка', 'Безмотылка', 'Балансир', 'Раттлин (виб)', 'Мотыль', 'Живец']

export const METHODS_BY_CITY = Object.fromEntries(
  cityIds.map((id) => [id, CITIES[id].theme === 'fresh' ? [...METHODS, ...WINTER_METHODS] : METHODS]),
) as Record<CityId, string[]>

const BAITS_BY_THEME: Record<'sea' | 'fresh', string[]> = {
  sea: ['Микроджиг', 'Силикон', 'Блесна', 'Воблер', 'Креветка', 'Морской червь', 'Навозный червь', 'Вертушка', 'Бомбарда', 'Пилькер', 'Булер', 'Мормышка', 'Мушка', 'Хлеб (тесто)'],
  fresh: ['Микроджиг', 'Блесна', 'Воблер', 'Червь', 'Опарыш', 'Кукуруза', 'Мушка', 'Хлеб (тесто)'],
}
export const BAITS_BY_CITY = Object.fromEntries(
  cityIds.map((id) => [id, CITIES[id].theme === 'fresh' ? [...BAITS_BY_THEME.fresh, ...WINTER_BAITS] : BAITS_BY_THEME.sea]),
) as Record<CityId, string[]>

// Union of the base baits (without the winter ones) — used only as the "tried
// every bait" achievement target, which is computed globally rather than per
// city (see achievements.ts).
export const ALL_BAITS = Array.from(new Set(Object.values(BAITS_BY_THEME).flat()))

// Water types each city's map actually has — streams were merged into rivers,
// and Moscow has no sea. 'stream' stays in the DB enum only so old rows and
// KIND_LABEL still type-check; nothing offers it any more.
export const WATER_KINDS_BY_CITY = Object.fromEntries(cityIds.map((id) => [id, CITIES[id].waterKinds])) as Record<CityId, Database['public']['Enums']['territory_kind'][]>

export const KIND_LABEL: Record<Database['public']['Enums']['territory_kind'], string> = labels('kind', ['sea', 'river', 'stream', 'lake', 'pond'] as const)

// Names stay Russian in the database (a catch stores «Окунь», «Спиннинг»,
// «Воблер» as text), so every other language translates for display only:
// a Russian value is looked up in the dictionary's Russian entries and the
// same key read in the current language. Russian itself is returned as is.
function reverse(group: Record<string, string>): Map<string, string> {
  return new Map(Object.entries(group).map(([key, name]) => [name, key]))
}
const SPECIES_BY_NAME = reverse(ru.species)
const BAIT_BY_NAME = reverse(ru.bait)
const METHOD_BY_NAME = reverse(ru.method)

export function localSpeciesName(name: string, key?: string): string {
  if (currentLanguage() === 'ru') return name
  const k = key && key in ru.species ? key : SPECIES_BY_NAME.get(name)
  return k ? tnd(`species.${k}`) : name
}

// For text written by hand (the FAQ's coin tables): the same lookup, blind to
// case and to «ё»/«е», returning the name as is when there is no match.
const SPECIES_LOOSE = new Map(Object.entries(ru.species).map(([key, name]) => [name.toLowerCase().replace(/ё/g, 'е'), key]))

export function localSpeciesNameLoose(name: string): string {
  const k = SPECIES_LOOSE.get(name.toLowerCase().replace(/ё/g, 'е'))
  return k ? tnd(`species.${k}`) : name
}

export function localBait(name: string): string {
  const k = currentLanguage() === 'ru' ? undefined : BAIT_BY_NAME.get(name)
  return k ? tnd(`bait.${k}`) : name
}

export function localMethod(name: string): string {
  const k = currentLanguage() === 'ru' ? undefined : METHOD_BY_NAME.get(name)
  return k ? tnd(`method.${k}`) : name
}

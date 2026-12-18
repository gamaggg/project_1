import type { Database } from '@/lib/types'
import { CITIES, type CityId } from '@/lib/data/city'
import { currentLanguage, labels, tnd } from '@/lib/i18n/runtime'
import { ru } from '@/lib/i18n/ru'
import { W4_FISH, W4_IDS, type W4CityId, type W4Fish } from '@/lib/data/citiesW4'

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
// Wave 4 (11.12.2026): each city plays one of the lists above, by W4_FISH (lib/data/citiesW4.ts).
const W4_CATEGORIES: Record<W4Fish, SpeciesCategory[]> = {
  moscow: ['predator', 'peaceful'],
  krd: ['predator', 'peaceful'],
  spb: ['predator', 'peaceful'],
  blacksea: ['marine', 'freshwater'],
  tbilisi: ['freshwater'],
  caspian: ['marine', 'freshwater'],
}
function w4Categories() {
  return Object.fromEntries(W4_IDS.map((id) => [id, W4_CATEGORIES[W4_FISH[id]]])) as Record<W4CityId, SpeciesCategory[]>
}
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
  ...w4Categories(),
}

// Species rows that belong to one city only, told apart by the suffix of the key: *_spb (the Gulf of
// Finland, Saint Petersburg), *_krd (the Kuban fish, Krasnodar), *_az (Azerbaijan's rivers) and *_csp
// (the Caspian Sea). Another city's list never shows them.
const LOCAL_SUFFIX = /_(spb|krd|az|csp|w4|w4b|w6|w6b)$/
const OWN_SUFFIX: Partial<Record<CityId, string>> = {
  spb: '_spb',
  krasnodar: '_krd',
  ...Object.fromEntries(W4_IDS.filter((id) => W4_FISH[id] === 'krd' || W4_FISH[id] === 'spb').map((id) => [id, `_${W4_FISH[id]}`])),
}

// Cities that play an exact list of rows instead of «every row of their categories»: the Azerbaijani
// ones (09.12.2026). Fish there that the other cities also have (sazan, sudak, okun…) are the same
// rows; the Caspian and Kura fish are their own *_az / *_csp rows. No sturgeon: banned in Azerbaijan.
const AZ_RIVER = ['sazan', 'sudak', 'som', 'leshch_az', 'zherekh_az', 'chekhon_az', 'usach', 'golavl', 'khramulya_az', 'shemaya_az', 'karas', 'karp', 'amur', 'tolstolobik', 'shchuka', 'okun']
const OWN_SPECIES: Partial<Record<CityId, string[]>> = {
  baku: ['kefal', 'morskoy_bychok', 'kutum_csp', 'vobla_csp', 'kaspiyskaya_selyd_csp', ...AZ_RIVER],
  ganja: [...AZ_RIVER, 'kutum_az', 'vobla_az'],
  qusar: [...AZ_RIVER, 'kutum_az', 'vobla_az', 'rechnaya_forel'],
}
// Wave 4 cities on the Caspian play Baku's list.
for (const id of W4_IDS) if (W4_FISH[id] === 'caspian') OWN_SPECIES[id] = OWN_SPECIES.baku

// Waves 5–6 (14.12.2026): South-East Asia and the Pacific coast of Russia play their own lists, not the
// Black Sea / Petersburg ones they had (there is no katran in Thailand, no salaka on Kamchatka). Pictures:
// fish_illustrations/fish_set_43 2. Rows *_w6 (and *_w6b, the same fish in the other category pair).
const TROPIC_SEA = ['gigantskiy_karanks_w6', 'gruper_w6', 'krasny_lutsian_w6', 'korolevskaya_makrel_w6', 'zheltopery_tunets_w6', 'korifena_w6', 'parusnik_w6', 'barrakuda_w4']
const TROPIC_FRESH = ['barramundi_w6', 'tilapiya_w6', 'pangasius_w6', 'siamskiy_karp_w6', 'klariyevy_som_w6', 'zmeegolov_w4']
for (const id of ['danang', 'nhatrang', 'hcmc', 'phuquoc', 'sihanoukville', 'penang', 'langkawi', 'singapore', 'pattaya', 'bangkok', 'samui', 'phuket', 'krabi'] as CityId[]) OWN_SPECIES[id] = [...TROPIC_SEA, ...TROPIC_FRESH]
// Inland: rivers and lakes only (their category pair is narrowed to freshwater below).
const TROPIC_INLAND = ['hanoi', 'chiangmai', 'kualalumpur'] as CityId[]
for (const id of TROPIC_INLAND) OWN_SPECIES[id] = TROPIC_FRESH
const PACIFIC = ['kizhuch_w6', 'nerka_w6', 'gorbusha_w6', 'keta_w6', 'malma_w6', 'mikizha_w6', 'navaga_w6', 'terpug_w6', 'paltus_w6', 'treska_w4', 'kharius_w4', 'kambala_spb', 'korjushka_spb', 'nalim_msk']
for (const id of ['kamchatka', 'magadan', 'sakhalin'] as CityId[]) OWN_SPECIES[id] = PACIFIC
for (const id of TROPIC_INLAND) CATEGORIES_BY_CITY[id] = ['freshwater']

// Rows a city's list has but its sea or rivers do not (waves 5–6): the Black Sea trout and herring in the
// Mediterranean and the Atlantic, the rotan (an Amur fish) in Western Europe.
const EXCLUDED_SPECIES: Partial<Record<CityId, string[]>> = {}

// Wave 4 (12.12.2026): the local fish a new city adds on top of its list. Rows *_w4 (and *_w4b, the same
// fish in the other category pair: the pilengas is marine in Crimea and peaceful in Rostov) are offered
// only to the cities named here; a city may also take another city's row of the right category
// (sazan_krd for the Volga, khramulya_az for Kutaisi). Pictures: fish_illustrations/fish_set_15 2.
const SEA_MED = ['dorada_w4', 'sarg_w4', 'barrakuda_w4']
const VOLGA = ['vobla_w4', 'sazan_krd', 'chekhon_krd']
const EXTRA_SPECIES: Partial<Record<CityId, string[]>> = {
  crimea: ['pilengas_w4', 'glossa_w4'],
  novoross: ['glossa_w4'],
  rostov: ['pilengas_w4b'],
  astrakhan: VOLGA,
  volgograd: VOLGA,
  saratov: VOLGA,
  atyrau: ['vobla_w4', 'sazan_krd'],
  ufa: ['kharius_w4'],
  perm: ['kharius_w4'],
  ekb: ['kharius_w4', 'pelyad_w4', 'ripus_w4'],
  chelyabinsk: ['pelyad_w4', 'ripus_w4'],
  petrozavodsk: ['kharius_w4'],
  kaliningrad: ['treska_w4', 'rybets_krd'],
  riga: ['treska_w4'],
  klaipeda: ['treska_w4'],
  tallinn: ['treska_w4'],
  krasnoyarsk: ['kharius_w4'],
  irkutsk: ['omul_w4', 'lenok_w4', 'kharius_w4'],
  ulaanbaatar: ['lenok_w4', 'kharius_w4'],
  ustkam: ['kharius_w4'],
  pavlodar: ['sazan_krd'],
  chisinau: ['sazan_krd'],
  belgrade: ['sazan_krd'],
  kutaisi: ['khramulya_az'],
  almaty: ['marinka_w4', 'zmeegolov_w4'],
  bishkek: ['marinka_w4'],
  issykkul: ['marinka_w4', 'chebachok_w4', 'sig_w4'],
  tashkent: ['marinka_w4', 'zmeegolov_w4'],
  samarkand: ['zmeegolov_w4'],
  dushanbe: ['marinka_w4'],
  antalya: SEA_MED,
  larnaca: SEA_MED,
  limassol: SEA_MED,
  budva: [...SEA_MED, 'skumbriya_w4'],
  istanbul: ['skumbriya_w4'],
}

// Waves 5–6 (14.12.2026): the local fish of the new cities (and the khamsa and the new Mediterranean fish for
// the Black Sea and Mediterranean cities already in the game). Same rules as above.
const MED_NEW = ['zuban_w6', 'seriola_w6', 'goluboy_tunets_w6', 'merluza_w6', 'konger_w6', 'ryba_mech_w6', 'sardina_w6', 'pagr_w6', 'khamsa_w6']
const MED = [...SEA_MED, 'skumbriya_w4', ...MED_NEW]
const ATLANTIC = ['dorada_w4', 'sarg_w4', 'skumbriya_w4', 'sardina_w6', 'merluza_w6', 'konger_w6', 'pagr_w6']
const NORTH_SEA = ['treska_w4', 'sayda_w6', 'piksha_w6', 'paltus_w6', 'zubatka_w6', 'morskoy_okun_sev_w6']
const SIBERIA = ['kharius_w4', 'lenok_w4', 'taymen_w6']
const OB_LENA = [...SIBERIA, 'nelma_w6', 'muksun_w6', 'chir_w6', 'pelyad_w4']
const AMUR = ['lenok_w4', 'kharius_w4', 'taymen_w6', 'verkhoglyad_w6', 'kosatka_skripun_w6', 'amursky_som_w6', 'zmeegolov_w6']
const ALPS = ['kharius_w4', 'ozernaya_forel_w6']
const DANUBE_ALPS = [...ALPS, 'khuchen_w6']
const WEST_FRESH = ['blek_bass_w6', 'usach_w6']
const W6_EXTRA: Partial<Record<CityId, string[]>> = {
  // The Mediterranean (and the four Mediterranean cities of wave 4 get the new fish too).
  ...Object.fromEntries(
    (['rhodes', 'corfu', 'thessaloniki', 'athens', 'patras', 'heraklion', 'genoa', 'venice', 'rome', 'naples', 'bari', 'catania', 'palermo', 'cagliari', 'rimini',
      'barcelona', 'valencia', 'alicante', 'malaga', 'palma', 'nice', 'dubrovnik', 'split', 'zadar', 'rijeka', 'pula', 'ulcinj', 'durres', 'sarande', 'vlore', 'piran',
      'beirut', 'izmir', 'bodrum', 'fethiye', 'alanya', 'mersin', 'kemer', 'finike', 'demre', 'kas', 'marmaris', 'antalya', 'larnaca', 'limassol', 'budva'] as CityId[]).map((id) => [id, MED]),
  ),
  ...Object.fromEntries((['lisbon', 'porto', 'faro', 'bilbao'] as CityId[]).map((id) => [id, ATLANTIC])),
  // The Black Sea: the khamsa everywhere, the mackerel for Turkey's coast and Constanța as for Istanbul.
  ...Object.fromEntries((['trabzon', 'samsun', 'sinop', 'hopa', 'rize', 'ordu', 'constanta'] as CityId[]).map((id) => [id, ['skumbriya_w4', 'khamsa_w6']])),
  ...Object.fromEntries((['batumi', 'sochi', 'anapa', 'varna', 'odesa', 'novoross'] as CityId[]).map((id) => [id, ['khamsa_w6']])),
  crimea: ['khamsa_w6'],
  istanbul: ['khamsa_w6'],
  // Norway and the North Sea, the Russian North; the Baltic takes the cod as Riga does.
  ...Object.fromEntries((['oslo', 'trondheim', 'bergen', 'stavanger', 'bodo', 'tromso'] as CityId[]).map((id) => [id, NORTH_SEA])),
  murmansk: [...NORTH_SEA, 'kharius_w4'],
  arkhangelsk: [...NORTH_SEA, 'kharius_w4'],
  ...Object.fromEntries((['copenhagen', 'aarhus', 'amsterdam', 'rotterdam', 'gothenburg'] as CityId[]).map((id) => [id, ['treska_w4', 'sayda_w6', 'piksha_w6']])),
  ...Object.fromEntries((['kiel', 'rostock', 'gdansk', 'szczecin', 'stockholm', 'malmo', 'helsinki', 'turku', 'oulu', 'narva'] as CityId[]).map((id) => [id, ['treska_w4']])),
  // Siberia, the Urals' north, Yakutia; the Amur.
  ...Object.fromEntries((['tomsk', 'surgut', 'nizhnevartovsk', 'khmansiysk', 'salekhard', 'yakutsk'] as CityId[]).map((id) => [id, OB_LENA])),
  barnaul: SIBERIA,
  novokuznetsk: SIBERIA,
  chita: SIBERIA,
  ulanude: [...SIBERIA, 'omul_w4'],
  khabarovsk: AMUR,
  blagoveshchensk: AMUR,
  // The Alps (the huchen lives in the Danube's basin: Inn, Salzach, Isar, Sava).
  ...Object.fromEntries((['innsbruck', 'salzburg', 'munich', 'ljubljana'] as CityId[]).map((id) => [id, DANUBE_ALPS])),
  ...Object.fromEntries((['bern', 'zurich', 'geneva', 'lugano'] as CityId[]).map((id) => [id, ALPS])),
  // Western Europe's rivers: the black bass and the barbel.
  ...Object.fromEntries((['madrid', 'seville', 'milan', 'turin', 'florence', 'paris', 'lyon', 'bordeaux', 'nantes', 'strasbourg'] as CityId[]).map((id) => [id, WEST_FRESH])),
  // The Danube and the far north.
  ...Object.fromEntries((['vienna', 'budapest', 'bratislava', 'bucharest'] as CityId[]).map((id) => [id, ['sazan_krd']])),
  rovaniemi: ['kharius_w4', 'sig_spb'],
  kiruna: ['kharius_w4', 'sig_spb'],
  // The Caucasus and Central Asia (Tbilisi's list).
  ...Object.fromEntries((['pyatigorsk', 'nalchik', 'vladikavkaz', 'grozny'] as CityId[]).map((id) => [id, ['khramulya_az']])),
  osh: ['marinka_w4'],
  bukhara: ['zmeegolov_w4'],
  sarajevo: ['kharius_w6b'],
}
for (const [id, keys] of Object.entries(W6_EXTRA) as [CityId, string[]][]) EXTRA_SPECIES[id] = [...(EXTRA_SPECIES[id] ?? []), ...keys.filter((k) => !(EXTRA_SPECIES[id] ?? []).includes(k))]
// The new Mediterranean and Atlantic cities drop the Black Sea trout and herring (the wave 4 ones keep them:
// players there have caught them); Western Europe drops the rotan.
for (const id of Object.keys(W6_EXTRA) as CityId[]) {
  if ((W6_EXTRA[id] === MED || W6_EXTRA[id] === ATLANTIC) && !['antalya', 'larnaca', 'limassol', 'budva'].includes(id)) EXCLUDED_SPECIES[id] = ['chernomorskaya_forel', 'chernomorskaya_selyd']
  if (W6_EXTRA[id] === WEST_FRESH) EXCLUDED_SPECIES[id] = ['rotan_msk']
}

// Wave 7 (18.12.2026): the world. Only fish already drawn (no new rows); what is still missing is listed in
// docs/40 Функции/Рыбы для городов 7-й волны.md. Same patterns as waves 5–6.
const W7_TROPIC_SEA = ['cairns', 'darwin', 'brisbane', 'goldcoast', 'nassau', 'belizecity', 'rio', 'florianopolis', 'salvador', 'recife', 'fortaleza', 'caracas', 'dili', 'portauprince',
  'roatan', 'puntacana', 'santodomingo', 'jakarta', 'bali', 'lombok', 'rajaampat', 'cartagena', 'tamarindo', 'havana', 'varadero', 'nosybe', 'cancun', 'playadelcarmen',
  'puertovallarta', 'loscabos', 'lapazmx', 'panama', 'portmoresby', 'sanjuan', 'paramaribo', 'miami', 'keywest', 'honolulu', 'manila', 'cebu', 'elnido', 'boracay', 'colombo',
  'galle', 'trincomalee', 'guayaquil', 'galapagos', 'montegobay', 'naha', 'georgetown', 'male', 'taipei', 'halong', 'phanthiet', 'mumbai', 'goa', 'hongkong', 'shenzhen',
  'macau', 'sanya', 'kotakinabalu', 'durban']
for (const id of W7_TROPIC_SEA) OWN_SPECIES[id as CityId] = [...TROPIC_SEA, ...TROPIC_FRESH]
// The Persian Gulf, the Gulf of Oman and the Red Sea: the tropical sea fish; almost no rivers there.
for (const id of ['doha', 'manama', 'dubai', 'abudhabi', 'fujairah', 'rasalkhaimah', 'muscat', 'salalah', 'hurghada', 'sharm', 'marsaalam', 'eilat']) OWN_SPECIES[id as CityId] = [...TROPIC_SEA, 'tilapiya_w6']
// Tropical and subtropical cities away from the sea: rivers and lakes only.
for (const id of ['manaus', 'iquitos', 'yangon', 'antananarivo', 'granada', 'asuncion', 'fozdoiguacu', 'guangzhou', 'saopaulo', 'brasilia', 'guatemala', 'sanjose', 'sansalvador']) {
  OWN_SPECIES[id as CityId] = TROPIC_FRESH
  CATEGORIES_BY_CITY[id as CityId] = ['freshwater']
}
// Salmon coasts of the North Pacific, as Kamchatka.
for (const id of ['vancouver', 'seattle', 'anchorage', 'sapporo', 'hakodate']) OWN_SPECIES[id as CityId] = PACIFIC
const W7_EXTRA: Record<string, string[]> = {
  ...Object.fromEntries(['marseille', 'ajaccio', 'chania', 'kyrenia', 'famagusta', 'tunis', 'sousse', 'djerba', 'alexandria', 'telaviv', 'haifa', 'ibiza', 'tangier'].map((id) => [id, MED])),
  ...Object.fromEntries(['tenerife', 'laspalmas', 'funchal', 'pontadelgada', 'casablanca', 'agadir', 'essaouira'].map((id) => [id, ATLANTIC])),
  ...Object.fromEntries(['edinburgh', 'aberdeen', 'inverness', 'glasgow', 'belfast', 'reykjavik', 'halifax', 'boston'].map((id) => [id, NORTH_SEA])),
  ...Object.fromEntries(['liverpool', 'cardiff', 'plymouth', 'brighton', 'dublin', 'galway', 'cork', 'brestfr', 'sansebastian', 'newyork'].map((id) => [id, ['treska_w4', 'sayda_w6', 'piksha_w6']])),
  ...Object.fromEntries(['london', 'manchester', 'birmingham', 'toulouse', 'lille', 'zaragoza'].map((id) => [id, WEST_FRESH])),
  katowice: ['usach_w6'],
  // North America's rivers and lakes: the black bass is at home there.
  ...Object.fromEntries(['toronto', 'montreal', 'ottawa', 'quebec', 'winnipeg', 'edmonton', 'calgary', 'chicago', 'lasvegas', 'denver', 'minneapolis', 'portland', 'dallas',
    'detroit', 'washington', 'atlanta', 'nashville', 'saltlake', 'phoenix'].map((id) => [id, ['blek_bass_w6']])),
}
for (const [id, keys] of Object.entries(W7_EXTRA)) EXTRA_SPECIES[id as CityId] = keys
// No Black Sea trout and herring outside the Black Sea, no rotan (an Amur fish) outside Eurasia and Poland.
const W7_ALL = W4_IDS.slice(W4_IDS.indexOf('sydney' as W4CityId))
for (const id of W7_ALL) {
  if (OWN_SPECIES[id]) continue
  if (W4_FISH[id] === 'blacksea') EXCLUDED_SPECIES[id] = ['chernomorskaya_forel', 'chernomorskaya_selyd']
  else if (id !== 'katowice') EXCLUDED_SPECIES[id] = ['rotan_msk']
}

const cityIds = Object.keys(CITIES) as CityId[]

// One fish, whatever the city: Moscow's and Petersburg's rows of a fish the
// southern cities also have (okun_msk, kumzha_spb) are the same fish as the
// base row (okun, kumzha) — only their category pair differs. The player's
// species statistics and the drawn pictures go by this key.
export function speciesBaseKey(key: string): string {
  return key.replace(/_(msk|spb|krd|az|csp|w4|w4b|w6|w6b)$/, '')
}

// The species a city offers (the catch form, the diary, the collection).
export function speciesOfCity<T extends { key: string; category: SpeciesCategory | string }>(all: readonly T[], city: CityId): T[] {
  const own = OWN_SPECIES[city]
  if (own) return all.filter((s) => own.includes(s.key))
  const categories = CATEGORIES_BY_CITY[city] as string[]
  const suffix = OWN_SUFFIX[city]
  const extra = EXTRA_SPECIES[city] ?? []
  const excluded = EXCLUDED_SPECIES[city] ?? []
  return all.filter(
    (s) =>
      !excluded.includes(s.key) &&
      (extra.includes(s.key) || (categories.includes(s.category) && (!LOCAL_SUFFIX.test(s.key) || (suffix !== undefined && s.key.endsWith(suffix))))),
  )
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

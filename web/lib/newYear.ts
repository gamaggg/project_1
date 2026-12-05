// Новый год в RANGE (04.12.2026, черновики supabase-drafts/new-year-2027/). Событие идёт с выкладки этого кода до конца
// 15 января 2027: снег на карте (выключается в профиле), новогодний экран загрузки, коллекция в магазине, календарь
// «До Нового года» (адвент-календарь 5–31 декабря), праздничные задания, «Мой год в RANGE», скидка 40% на монеты и ключи за Звёзды и поздравление от бота
// 31.12. Подарочные сектора и медаль «Первая рыба 2027» убраны 05.12.2026 по решению владельца. Числа здесь — те же, что в базе (сверять с 01_new_year.sql при любой правке).

// Конец события: 16.01.2027 00:00 по Киеву и Софии (самые западные наши города) = 01:00 по Москве, 02:00 по Тбилиси.
// Так 15 января целиком входит в событие в каждом городе. В базе то же время — _ny_end().
// «С наступающим» до полуночи 1 января по времени устройства, потом «С Новым годом» (05.12.2026).
export function nyWishIsNew(now: Date = new Date()): boolean {
  return now.getFullYear() >= 2027
}

export const NY_END = Date.parse('2027-01-15T22:00:00Z')

// Новогодняя скидка на пакеты монет и ключей за Звёзды (05.12.2026, вместо бонуса +50% к монетам): −40% с выпуска
// до конца события (NY_END). Цены: 50→30, 125→75, 350→210 за монеты; 40→24, 100→60, 150→90 за ключи. В базе —
// _ny_sale_active и get_stars_products (supabase-drafts/new-year-2027/08_sale_discount.sql).
export const NY_SALE_PERCENT = 40
// И скидка 30% на новогоднюю коллекцию за Звёзды в то же окно: фон «Салют» и скин «Гирлянда» 150→105, рамка «Гирлянда»
// и имя «Иней» 100→70, комплект 300→210 (те же 08_sale_discount.sql). «Снежинки» за монеты — 1100, без скидки.
export const NY_COLLECTION_DISCOUNT = 30

// Адвент-календарь «До Нового года» (05.12.2026): 27 дверец, по одной на каждую дату с 5 по 31 декабря (по времени
// города игрока). Дверца открывается только в свой день, пропущенную не открыть; дверцы дат до выпуска не показываются.
// Что за дверцей — секрет, пока её не откроешь. День N = 5 декабря + (N − 1). В базе то же — _ny_advent_reward
// (supabase-drafts/new-year-2027/04_advent_december.sql).
export type AdventReward =
  | { kind: 'coins'; amount: number }
  | { kind: 'key' }
  | { kind: 'shield' }
  | { kind: 'double_coins' }
  | { kind: 'skin'; itemId: string }

export const NY_ORNAMENT_SKIN = 'skin_ny_ornament'
export const ADVENT_START = '2026-12-05'
export const ADVENT_DAYS = 27

const c = (amount: number): AdventReward => ({ kind: 'coins', amount })
export const ADVENT_REWARDS: AdventReward[] = [
  c(30), c(30), c(35), c(35), c(40), // 5–9
  { kind: 'shield' }, // 10
  c(40), c(45), // 11–12
  { kind: 'key' }, // 13
  c(45), c(50), c(50), c(55), c(55), c(60), // 14–19
  { kind: 'key' }, // 20
  { kind: 'shield' }, // 21
  c(60), c(65), // 22–23
  { kind: 'double_coins' }, // 24
  c(65), c(70), // 25–26
  { kind: 'key' }, // 27
  c(70), c(75), c(80), // 28–30
  { kind: 'skin', itemId: NY_ORNAMENT_SKIN }, // 31
]

// Число декабря у дверцы.
export const adventDateOfDay = (day: number) => 4 + day
// Календарь живёт до конца 31 декабря (по дате игрока, в базе — по часовому поясу его города), потом пропадает;
// остальное новогоднее — до NY_END. На время календаря ежедневная награда стоит на паузе (10_daily_pause.sql).
export const ADVENT_LAST_DATE = '2026-12-31'
// «Мой год в RANGE» доступен сразу с выпуска Нового года и до NY_END (05.12.2026, владелец: не ждать 25 декабря):
// окно при первом входе (lib/yearTopModal.ts), стикер на карте, карточка на экране события. Цифры база считает
// по сегодняшний день (_ny_year_recap: с 1 января до конца года, по текущий момент).
// Снежинка: шесть лучей через 60°, у каждого конца «рожки» (кнопка снега, вкладка магазина, угол шапки).
export const SNOWFLAKE_PATH = 'M12 2v20M3.34 7l17.32 10M3.34 17L20.66 7M9.5 3.5L12 6l2.5-2.5M3.38 9.92L6.8 9l-.91-3.42M5.89 18.42L6.8 15l-3.42-.92M14.5 20.5L12 18l-2.5 2.5M20.62 14.08L17.2 15l.91 3.42M18.11 5.58L17.2 9l3.42.92'
export function isAdventOver(now: Date = new Date()): boolean {
  return now >= new Date(2027, 0, 1)
}

// Щит из календаря, когда запас уже полный (3): вместо него монеты.
export const ADVENT_SHIELD_FALLBACK_COINS = 100

// Новогодняя коллекция: что продаётся только в дни события (после 15.01 карточку видит лишь тот, у кого вещь есть).
export const NY_ITEMS = {
  garlandSkin: 'skin_ny_garland',
  snowflakesSkin: 'skin_ny_snowflakes',
  ornamentSkin: NY_ORNAMENT_SKIN,
  saluteBg: 'bg_gl_salute',
  garlandFrame: 'frame_ny_garland',
  frostName: 'name_ny_frost',
  kit: 'kit_ny',
} as const
export const NY_ITEM_IDS = new Set<string>(Object.values(NY_ITEMS))
export const isNewYearItem = (id: string | null | undefined) => !!id && NY_ITEM_IDS.has(id)

// Цены без скидки: за монеты — только скин «Снежинки» 1100 (с 05.12.2026, было 600); за Звёзды — рамка «Гирлянда» и имя «Иней» по 100 (с 05.12.2026, как
// остальные живые рамки и имена), скин «Гирлянда» 150, фон «Салют в полночь» 150, комплект 300 (вместо 350). Скин «Ёлочная игрушка» не продаётся: только дверца 31 декабря.
export const NY_PRICES = {
  snowflakesSkin: 1100,
  frostNameStars: 100,
  garlandFrameStars: 100,
  garlandSkinStars: 150,
  saluteBgStars: 150,
  kitStars: 300,
} as const

// Принудительно включить или выключить новогоднее оформление на этом устройстве (для проверки): ?ny=1 / ?ny=0
// запоминается в localStorage. Без этого — по дате.
const OVERRIDE_KEY = 'range:ny-override'

export function newYearOverride(): boolean | null {
  if (typeof window === 'undefined') return null
  try {
    const q = new URLSearchParams(window.location.search).get('ny')
    if (q === '1' || q === '0') window.localStorage.setItem(OVERRIDE_KEY, q)
    const v = window.localStorage.getItem(OVERRIDE_KEY)
    return v === '1' ? true : v === '0' ? false : null
  } catch {
    return null
  }
}

// Идёт ли событие сейчас. На сервере (первая отрисовка) — только по дате; в браузере ещё и ручной переключатель.
export function isNewYearActive(now: number = Date.now()): boolean {
  const o = newYearOverride()
  if (o !== null) return o
  return now < NY_END
}

export function isNySaleActive(now: number = Date.now()): boolean {
  return now < NY_END
}

// Снег на карте можно выключить в профиле, в настройках внизу экрана (хранится на устройстве, по умолчанию включён).
const SNOW_KEY = 'range:ny-snow'
export const SNOW_EVENT = 'range:ny-snow'
export function readSnowEnabled(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(SNOW_KEY) !== '0'
  } catch {
    return true
  }
}
export function writeSnowEnabled(on: boolean) {
  try {
    window.localStorage.setItem(SNOW_KEY, on ? '1' : '0')
  } catch {}
  // Карта остаётся на экране под профилем: скажем ей сразу.
  window.dispatchEvent(new Event(SNOW_EVENT))
}

// Сколько дней осталось до конца события — для подписи «ещё N дней» на вкладке магазина.
export function newYearDaysLeft(now: number = Date.now()): number {
  return Math.max(0, Math.ceil((NY_END - now) / 86_400_000))
}

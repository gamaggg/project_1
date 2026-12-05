'use client'

import { useEffect, useMemo, useState } from 'react'
import type { Territory } from '@/lib/data/types'
import { territoryFromRow, withCorners, type SectorGeometryFileOnDisk } from '@/lib/data/territoryMerge'
import { SECTOR_GEOMETRY_VERSION } from '@/lib/data/sectorGeometryVersion'
import { DEFAULT_TERRITORY_COLOR } from '@/lib/data/territoryColors'
import { AVATAR_FRAMES } from '@/lib/data/shopItems'
import { NAME_STYLES } from '@/lib/data/nameStyles'
import { TERRITORY_SKINS } from '@/lib/data/territorySkins'
import { HERO_BACKGROUNDS } from '@/lib/data/heroBackgrounds'
import { NY_KIT } from '@/lib/data/glKits'
import { NySaleTimer } from '@/components/app-shell/screens/ShopScreen'
import { TerritoryThumbnailMapView } from '@/components/app-shell/TerritoryThumbnailMapView'
import { AvatarFrameRing } from '@/components/app-shell/AvatarFrameRing'
import { StyledName } from '@/components/app-shell/StyledName'
import { SkinPreview } from '@/components/app-shell/SkinPreview'
import { CoinIcon } from '@/components/app-shell/CoinIcon'
import { HexLoader } from '@/components/app-shell/HexLoader'
import { StarsShop } from '@/components/app-shell/StarsShop'
import { KitsSection } from '@/components/app-shell/GlShop'
import { glFamily, glPresetOf } from '@/components/app-shell/glFamilies'
import { NewYearLoading } from '@/components/app-shell/newyear/NewYearLoading'
import { NewYearBanner } from '@/components/app-shell/newyear/NewYearBanner'
import { MapSnow } from '@/components/app-shell/newyear/MapSnow'
import { NewYearBody } from '@/components/app-shell/newyear/NewYearScreen'
import { YearCard, YearRecapPlayer } from '@/components/app-shell/newyear/YearRecap'
import { YearTopModal } from '@/components/app-shell/newyear/YearTopModal'
import { SALUTE_PRESETS } from '@/components/app-shell/newyear/SaluteBackground'
import type { AdventClaim, AdventDay, AdventState, YearRecap } from '@/lib/supabase/queries/newYear'
import { ADVENT_DAYS, ADVENT_REWARDS, ADVENT_SHIELD_FALLBACK_COINS, ADVENT_START, NY_ITEMS, NY_PRICES, adventDateOfDay } from '@/lib/newYear'
import { tn } from '@/lib/i18n/runtime'

// Новый год в RANGE (04.12.2026) на одной странице, теми же компонентами и стилями, что в приложении. Игрок, монеты и
// уловы выдуманные. Календарь, монеты и купленное здесь запоминаются в этом браузере (localStorage), кнопка
// «Сбросить демо» возвращает всё как было. В базу отсюда ничего не уходит.

const STORE = 'range:ny-demo'
type Demo = { today: number; claims: Record<number, AdventClaim>; coins: number; shields: number; owned: string[] }
const DEMO0: Demo = { today: 1, claims: {}, coins: 2400, shields: 1, owned: [] }

function loadDemo(): Demo {
  try {
    const v = window.localStorage.getItem(STORE)
    return v ? { ...DEMO0, ...(JSON.parse(v) as Demo) } : DEMO0
  } catch {
    return DEMO0
  }
}


// «Мой год» выдуманного игрока: числа похожи на живого активного игрока Батуми (прогон 04.12.2026), имя и фото — нет.
const YEAR: YearRecap = {
  year: 2026,
  name: 'Гоша Рыбак',
  avatarUrl: null,
  city: 'batumi',
  catches: 333,
  days: 41,
  species: 13,
  sectorsTaken: 68,
  sectorsHeld: 4,
  coinsEarned: 18466,
  likes: 392,
  firstCatchAt: '2026-09-06T06:40:00Z',
  topSpecies: [
    { key: 'stavrida', name: 'Ставрида', count: 189 },
    { key: 'skorpena', name: 'Скорпена', count: 43 },
    { key: 'barabulya', name: 'Барабуля', count: 30 },
  ],
  best: { species: 'kefal', name: 'Кефаль', lengthCm: 41, weightKg: 0.9, photoUrl: null, caughtAt: '2026-10-18T07:10:00Z' },
  favSector: { territoryId: 'B1173', catches: 144 },
  months: [0, 0, 0, 0, 0, 0, 0, 0, 37, 209, 82, 5],
  clan: { name: 'BFC', crest: null },
  awards: 13,
  rankInCity: 1,
  playersInCity: 32,
}

// Магазин, вкладка «Новый год»: порядок как в ShopScreen (NY_ORDER).
type NyItem = { id: string; cat: 'hero_bg' | 'territory_skin' | 'avatar_frame' | 'name_style'; coins?: number; stars?: number; lock?: boolean }
const NY_SHOP: NyItem[] = [
  { id: NY_ITEMS.saluteBg, cat: 'hero_bg', stars: NY_PRICES.saluteBgStars },
  { id: NY_ITEMS.garlandSkin, cat: 'territory_skin', stars: NY_PRICES.garlandSkinStars },
  { id: NY_ITEMS.garlandFrame, cat: 'avatar_frame', stars: NY_PRICES.garlandFrameStars },
  { id: NY_ITEMS.frostName, cat: 'name_style', stars: NY_PRICES.frostNameStars },
  { id: NY_ITEMS.snowflakesSkin, cat: 'territory_skin', coins: NY_PRICES.snowflakesSkin },
  { id: NY_ITEMS.ornamentSkin, cat: 'territory_skin', lock: true },
]
const itemName = (i: NyItem) =>
  (i.cat === 'hero_bg' ? HERO_BACKGROUNDS : i.cat === 'avatar_frame' ? AVATAR_FRAMES : i.cat === 'name_style' ? NAME_STYLES : TERRITORY_SKINS).find((x) => x.id === i.id)?.label ?? i.id

const CHALLENGES = [
  { id: 'ny_zimniy_pochin', name: 'Зимний почин', about: 'Любой улов за неделю', coins: 40 },
  { id: 'ny_moroznoe_utro', name: 'Морозное утро', about: 'Улов до 08:00', coins: 50 },
  { id: 'ny_novogodnyaya_noch', name: 'Новогодняя ночь', about: 'Улов между 00:00 и 05:00', coins: 60 },
  { id: 'ny_trofey', name: 'Праздничный трофей', about: 'Улов от 30 см', coins: 50 },
  { id: 'ny_kanikuly', name: 'Каникулы', about: 'Улов в субботу или воскресенье', coins: 40 },
]

const muted = { fontSize: 12.5, lineHeight: 1.45, color: 'var(--ink-soft)' } as const

function Section({ id, n, title, about, children }: { id?: string; n: number; title: string; about: string; children: React.ReactNode }) {
  return (
    <section id={id} style={{ margin: '0 0 34px', scrollMarginTop: 12 }}>
      <h2 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 4px' }}>
        {n}. {title}
      </h2>
      <p style={{ ...muted, margin: '0 0 12px' }}>{about}</p>
      {children}
    </section>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`filter-chip${on ? ' active' : ''}`} onClick={onClick}>
      {children}
    </button>
  )
}

function Table({ rows }: { rows: [string, string][] }) {
  return (
    <div style={{ background: 'var(--surface)', borderRadius: 16, overflow: 'hidden', border: '1px solid var(--line)' }}>
      {rows.map(([a, b], i) => (
        <div key={i} style={{ display: 'flex', gap: 10, padding: '9px 12px', borderTop: i ? '1px solid var(--line)' : 'none', fontSize: 13, lineHeight: 1.4 }}>
          <span style={{ flex: '0 0 44%', color: 'var(--ink-soft)' }}>{a}</span>
          <b style={{ fontWeight: 700 }}>{b}</b>
        </div>
      ))}
    </div>
  )
}

function Bubble({ who, text, button }: { who: 'bot' | 'feed'; text: string; button?: string }) {
  return (
    <div style={{ background: who === 'bot' ? '#EEF5FC' : 'var(--surface)', border: '1px solid var(--line)', borderRadius: 16, padding: '10px 12px', marginBottom: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--ink-faint)', marginBottom: 4 }}>{who === 'bot' ? 'Бот @catchrangebot' : 'Лента «Активность»'}</div>
      <div style={{ fontSize: 13.5, lineHeight: 1.45, whiteSpace: 'pre-line' }}>{text}</div>
      {button && (
        <div style={{ marginTop: 8, textAlign: 'center', fontSize: 13, fontWeight: 700, color: '#2F7BEF', background: '#fff', borderRadius: 10, padding: '7px 0' }}>{button}</div>
      )}
    </div>
  )
}

export function NewYearPreview() {
  const [demo, setDemo] = useState<Demo>(DEMO0)
  const [ready, setReady] = useState(false)
  const [sector, setSector] = useState<Territory | null>(null)
  const [snow, setSnow] = useState(true)
  const [sale, setSale] = useState(true)
  // Только для обзора: открыть любую дверцу, не переключая «сегодня» (в приложении — только сегодняшнюю).
  const [anyDoor, setAnyDoor] = useState(false)
  const [loadKey, setLoadKey] = useState(0)
  const [preset, setPreset] = useState('city')
  const [worn, setWorn] = useState<{ frame?: string; name?: string; bg?: boolean }>({ frame: NY_ITEMS.garlandFrame, name: NY_ITEMS.frostName, bg: true })
  const [yearOpen, setYearOpen] = useState(false)
  const [yearTop, setYearTop] = useState(false)
  const [after25, setAfter25] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the demo's saved state, read once after the first paint
    setDemo(loadDemo())
    setReady(true)
  }, [])
  useEffect(() => {
    if (!ready) return
    try {
      window.localStorage.setItem(STORE, JSON.stringify(demo))
    } catch {}
  }, [demo, ready])

  useEffect(() => {
    fetch(`/data/sectors-B.${SECTOR_GEOMETRY_VERSION}.json`)
      .then((r) => r.json())
      .then((raw: SectorGeometryFileOnDisk) => {
        const s = withCorners(raw).sectors.find((x: { id: string }) => x.id === 'B1173')
        if (s) setSector({ ...territoryFromRow(undefined, s.id, s.kind, s.lat, s.lng, s.corners, undefined), status: 'free' })
      })
      .catch(() => {})
  }, [])

  // Календарь: 27 дверец, 5–31 декабря; «сегодня» выбирается кнопками ниже.
  const advent: AdventState = useMemo(() => {
    const days: AdventDay[] = ADVENT_REWARDS.map((reward, i) => {
      const day = i + 1
      const c = demo.claims[day]
      return {
        day,
        date: `2026-12-${String(adventDateOfDay(day)).padStart(2, '0')}`,
        reward,
        status: c ? 'claimed' : anyDoor || day === demo.today ? 'today' : day < demo.today ? 'missed' : 'future',
        got: c?.kind ?? null,
        amount: c?.amount ?? null,
      }
    })
    return { days, today: demo.today, startDate: ADVENT_START }
  }, [demo.today, demo.claims, anyDoor])

  // То же, что claim_ny_advent: дверца только в свой день, щит при полном запасе (3) — 100 монет.
  async function claim(day: number): Promise<AdventClaim> {
    await new Promise((r) => setTimeout(r, 350))
    if ((!anyDoor && day !== demo.today) || demo.claims[day]) throw new Error('NY:not_today')
    const reward = ADVENT_REWARDS[day - 1]
    let c: AdventClaim
    if (reward.kind === 'shield' && demo.shields >= 3) c = { day, kind: 'shield_coins', amount: ADVENT_SHIELD_FALLBACK_COINS, itemId: null }
    else c = { day, kind: reward.kind, amount: reward.kind === 'coins' ? reward.amount : 0, itemId: reward.kind === 'skin' ? reward.itemId : null }
    setDemo((d) => ({
      ...d,
      claims: { ...d.claims, [day]: c },
      coins: d.coins + (c.kind === 'coins' || c.kind === 'shield_coins' ? c.amount : 0),
      shields: d.shields + (c.kind === 'shield' ? 1 : 0),
      owned: c.itemId && !d.owned.includes(c.itemId) ? [...d.owned, c.itemId] : d.owned,
    }))
    return c
  }

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const salute = glFamily('salute')!
  const owned = new Set(demo.owned)

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', overflowY: 'auto', height: '100dvh' }}>
      <div style={{ maxWidth: 420, margin: '0 auto', padding: '18px 16px 90px' }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Новый год в RANGE</h1>
        <p style={{ ...muted, margin: '6px 0 10px' }}>
          Отчёт: всё новогоднее обновление на одной странице, теми же компонентами и стилями, что в приложении. Игрок и монеты выдуманные. <b>Календарь, монеты и купленное здесь запоминаются в этом браузере</b> — кнопка «Сбросить демо» внизу календаря возвращает всё как было. В базу отсюда ничего не уходит.
        </p>
        <p style={{ ...muted, margin: '0 0 22px' }}>
          В самом приложении (на локалке) всё новогоднее включается по дате до 15 января; принудительно — <code>?ny=1</code>, выключить — <code>?ny=0</code> (запоминается на устройстве). Данные (календарь, подарки, «Мой год») придут из базы только после миграции.
        </p>

        <Section n={1} title="Экран загрузки" about="Пока приложение грузится: снег, шестиугольник-загрузчик горит гирляндой, внизу сменяются праздничные фразы (до полуночи 31.12 — одни, после — другие). Показывается с выкладки до конца 15 января.">
          <div key={loadKey} className="nyp-load" style={{ position: 'relative', height: 560, borderRadius: 22, overflow: 'hidden', border: '1px solid var(--line)' }}>
            {/* Экран загрузки в приложении во весь экран (position: fixed) — здесь в рамке. */}
            <style>{'.nyp-load .app-shell{position:absolute;inset:0;height:auto;min-height:0;max-width:none;padding-bottom:60px}'}</style>
            <NewYearLoading />
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center' }}>
            <button className="btn-secondary" style={{ marginTop: 0, flex: 1 }} onClick={() => setLoadKey((k) => k + 1)}>
              Показать заново
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', background: '#fff', borderRadius: 18, padding: '18px 0 12px', marginTop: 10, border: '1px solid var(--line)' }}>
            <div style={{ textAlign: 'center' }}>
              <HexLoader size={0.7} />
              <div style={{ ...muted, marginTop: 8 }}>Обычный</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <HexLoader size={0.7} garland />
              <div style={{ ...muted, marginTop: 8 }}>Гирлянда</div>
            </div>
          </div>
        </Section>

        <Section n={2} title="Снег на карте и плашка в профиле" about="Над картой идёт снег. Выключается в профиле, в настройках внизу экрана («Снег на карте», по умолчанию включён, выбор запоминается на устройстве); при «уменьшении движения» снега нет. Плашка «Новый год в RANGE» стоит в профиле между статистикой и «Челленджами»/«Магазином» и ведёт на экран события; жёлтая точка — сегодняшняя дверца не открыта.">
          <div id="ny-map" style={{ position: 'relative', borderRadius: 20, overflow: 'hidden' }}>
            {sector ? (
              <TerritoryThumbnailMapView territory={sector} myTerritoryColor={DEFAULT_TERRITORY_COLOR} ownerInitials="" fit={{ baseHeight: 320, gap: 60, bottomCover: 0 }} />
            ) : (
              <div style={{ height: 320, background: '#DCE9F5' }} />
            )}
            {snow && <MapSnow />}
          </div>
          <div className="perm-switch-row" style={{ borderBottom: 'none', padding: '12px 4px 0' }}>
            <div className="perm-switch-label">{tn('ny.snowSetting')}</div>
            <button className={`perm-switch${snow ? ' on' : ''}`} aria-label={tn('ny.snowSetting')} onClick={() => setSnow((v) => !v)} />
          </div>
          <p style={{ ...muted, fontSize: 12, margin: '4px 4px 12px' }}>Так переключатель выглядит в профиле, под уведомлениями Telegram. Плашка в профиле:</p>
          <NewYearBanner onOpen={() => go('ny-event')} today={demo.claims[demo.today] || demo.today > ADVENT_DAYS ? null : demo.today} />
        </Section>

        <Section id="ny-event" n={3} title="Экран события и адвент-календарь" about="Открывается с плашки в профиле, из поздравления 31.12 и из ленты. Шапка с гирляндой и отсчётом до полуночи 31 декабря. Календарь — 27 дверец, 5–31 декабря: что внутри, не видно, пока не откроешь; открыть можно только сегодняшнюю, пропущенную не догнать. Ниже можно «перемотать» дни.">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {Array.from({ length: ADVENT_DAYS + 1 }, (_, i) => i + 1).map((d) => (
              <Chip key={d} on={demo.today === d} onClick={() => setDemo((s) => ({ ...s, today: d }))}>
                {d > ADVENT_DAYS ? 'после 31-го' : `${adventDateOfDay(d)}.12`}
              </Chip>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12, fontSize: 13 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800 }}>
              <CoinIcon size={20} /> {demo.coins.toLocaleString('ru-RU')}
            </span>
            <span style={{ color: 'var(--ink-soft)' }}>· щитов в запасе: {demo.shields}</span>
            <Chip on={demo.shields >= 3} onClick={() => setDemo((s) => ({ ...s, shields: s.shields >= 3 ? 1 : 3 }))}>
              запас щитов полный
            </Chip>
            <Chip on={sale} onClick={() => setSale((s) => !s)}>
              скидка идёт
            </Chip>
            <Chip on={anyDoor} onClick={() => setAnyDoor((v) => !v)}>
              открыть любую дверцу
            </Chip>
            <Chip on={after25} onClick={() => setAfter25((v) => !v)}>
              с 25 декабря («Мой год» карточкой)
            </Chip>
          </div>
          <div className={anyDoor ? 'ny-preview-anydoor' : undefined} style={{ background: 'var(--bg)', borderRadius: 20, border: '1px solid var(--line)', padding: '12px 12px 16px' }}>
            <NewYearBody
              advent={advent}
              onClaim={claim}
              year={YEAR}
              yearUserId={null}
              skinColor={DEFAULT_TERRITORY_COLOR}
              onOpenShop={() => go('ny-shop')}
              onOpenTopUp={() => go('ny-stars')}
              saleOn={sale}
              yearTopOn={after25}
            />
          </div>
          <button className="btn-secondary" style={{ marginTop: 10 }} onClick={() => setDemo(DEMO0)}>
            Сбросить демо (календарь, монеты, купленное)
          </button>
          <div style={{ marginTop: 12 }}>
            <Table
              rows={ADVENT_REWARDS.map((r, i) => [
                `${adventDateOfDay(i + 1)} декабря`,
                r.kind === 'coins'
                  ? `${r.amount} монет`
                  : r.kind === 'key'
                    ? 'Ключ от секретного бокса'
                    : r.kind === 'shield'
                      ? `Щит (если запас полный — ${ADVENT_SHIELD_FALLBACK_COINS} монет)`
                      : r.kind === 'double_coins'
                        ? '×2 монеты на 24 часа'
                        : 'Скин «Ёлочная игрушка» (только здесь)',
              ])}
            />
          </div>
        </Section>

        <Section n={4} title="«Мой год в RANGE»" about="Итоги 2026 года историей, как итоги года у музыкальных сервисов: до 11 экранов (заставка, уловы, первый улов, месяцы, виды, улов года, лайки, сектора, место в городе, рыбацкий характер, сводка). Цифры набегают, у каждого экрана свой цвет. На экране события — только кнопка «Смотреть», без цифр. Ниже — финальная карточка.">
          <button className="btn-primary" onClick={() => setYearOpen(true)}>
            Открыть «Мой год в RANGE»
          </button>
          {/* С 25 декабря итоги один раз всплывают окном при входе (как «Итоги недели»), первым из всех окон. */}
          <button className="btn-secondary" style={{ marginTop: 8, width: '100%' }} onClick={() => setYearTop(true)}>
            Окно «Мой год» (с 25 декабря при входе)
          </button>
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'center' }}>
            <div style={{ width: 300, borderRadius: 22, overflow: 'hidden' }}>
              <YearCard d={YEAR} />
            </div>
          </div>
        </Section>

        <Section id="ny-shop" n={5} title="Магазин: вкладка «Новый год»" about={`Первая вкладка магазина, только до 15 января и не из бокса. На всё за Звёзды скидка 30% (цены ниже — без неё). За монеты: скин «Снежинки» ${NY_PRICES.snowflakesSkin}. За Звёзды: рамка «Гирлянда» ${NY_PRICES.garlandFrameStars} ⭐, имя «Иней» ${NY_PRICES.frostNameStars} ⭐, скин «Гирлянда» ${NY_PRICES.garlandSkinStars} ⭐, фон «Салют в полночь» ${NY_PRICES.saluteBgStars} ⭐, комплект ${NY_PRICES.kitStars} ⭐. Купленное остаётся навсегда.`}>
          <div style={{ position: 'relative', isolation: 'isolate', borderRadius: 20, overflow: 'hidden', background: '#0B1230', padding: '26px 18px', display: 'flex', alignItems: 'center', gap: 16, minHeight: 140 }}>
            {worn.bg && <div style={{ position: 'absolute', inset: 0, zIndex: -1 }}>{salute.render(glPresetOf(salute, preset))}</div>}
            <div className="shop-card-avatar" style={{ width: 76, height: 76 }}>
              <AvatarFrameRing frame={AVATAR_FRAMES.find((f) => f.id === worn.frame)} />
              <div className="shop-card-avatar-inner">ГР</div>
            </div>
            <div className="profile-hero-name" style={{ margin: 0, color: '#fff' }}>
              <StyledName name="Гоша Рыбак" styleId={worn.name} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '10px 0 4px' }}>
            {SALUTE_PRESETS.map((p) => (
              <Chip key={p.id} on={preset === p.id} onClick={() => setPreset(p.id)}>
                Салют: {p.ru}
              </Chip>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
            <Chip on={!!worn.bg} onClick={() => setWorn((w) => ({ ...w, bg: !w.bg }))}>
              фон
            </Chip>
            <Chip on={!!worn.frame} onClick={() => setWorn((w) => ({ ...w, frame: w.frame ? undefined : NY_ITEMS.garlandFrame }))}>
              рамка
            </Chip>
            <Chip on={!!worn.name} onClick={() => setWorn((w) => ({ ...w, name: w.name ? undefined : NY_ITEMS.frostName }))}>
              имя
            </Chip>
          </div>

          <div className="ny-shop-head">
            <div className="ny-shop-head-text">
              <div className="ny-shop-head-title">{tn('ny.shopTitle')}</div>
              <div className="ny-shop-head-sub">{tn('ny.shopSub')}</div>
            </div>
            <NySaleTimer />
          </div>
          <KitsSection
            head={null}
            kits={[NY_KIT]}
            products={new Map([[NY_KIT.kit, { id: NY_KIT.kit, kind: 'kit' as const, amount: 0, itemId: null, stars: Math.round(NY_PRICES.kitStars * 0.7), oldStars: NY_PRICES.kitStars, owned: false, ownedAny: false }]])}
            owned={owned}
            wornKit={() => false}
            presetFor={(f) => glPresetOf(f, preset)}
            displayName="Гоша Рыбак"
            avatarUrl={null}
            onBuy={() => {}}
            onEquip={() => {}}
            onTryOn={() => {}}
            busy={false}
            kitTitle={() => tn('ny.kitTitle')}
          />
          <div className="shop-grid ny-shop-grid" style={{ marginTop: 14 }}>
            {NY_SHOP.map((item) => {
              const has = owned.has(item.id)
              return (
                <div key={item.id} className="shop-card shop-card-legendary">
                  {item.cat === 'territory_skin' ? (
                    <SkinPreview skinId={item.id} color={DEFAULT_TERRITORY_COLOR} />
                  ) : item.cat === 'avatar_frame' ? (
                    <div className="shop-card-preview">
                      <div className="shop-card-avatar">
                        <AvatarFrameRing frame={AVATAR_FRAMES.find((f) => f.id === item.id)} />
                        <div className="shop-card-avatar-inner">ГР</div>
                      </div>
                    </div>
                  ) : item.cat === 'name_style' ? (
                    <div className="shop-card-name-preview">
                      <StyledName name="Гоша" styleId={item.id} />
                    </div>
                  ) : (
                    <div className="shop-card-bg-preview" style={{ position: 'relative', overflow: 'hidden' }}>
                      {salute.render(glPresetOf(salute, preset), true)}
                    </div>
                  )}
                  <div className="shop-card-name">{itemName(item)}</div>
                  {has ? (
                    <button className="btn-secondary">Надеть</button>
                  ) : item.lock ? (
                    <div className="ny-lock-note">{tn('ny.ornamentLock')}</div>
                  ) : item.stars ? (
                    <button className="btn-primary shop-price-btn" onClick={() => setDemo((d) => ({ ...d, owned: [...d.owned, item.id] }))}>
                      {Math.round(item.stars * 0.7)} ⭐ <s className="ny-sale-old">{item.stars}</s>
                    </button>
                  ) : (
                    <button
                      className="btn-primary shop-price-btn"
                      disabled={demo.coins < (item.coins ?? 0)}
                      onClick={() => setDemo((d) => ({ ...d, coins: d.coins - (item.coins ?? 0), owned: [...d.owned, item.id] }))}
                    >
                      {item.coins?.toLocaleString('ru-RU')}
                      <CoinIcon size={16} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
          <p style={{ ...muted, fontSize: 12, margin: '8px 0 0' }}>
            Здесь «покупка» за Звёзды просто кладёт вещь в демо-инвентарь; в приложении она идёт через счёт Telegram. «Ёлочную игрушку» можно получить, открыв 12-ю дверцу календаря выше.
          </p>
        </Section>

        <Section id="ny-stars" n={6} title="Скидка 40% на монеты и ключи" about="С выпуска до конца 15 января все пакеты монет и ключей за Звёзды на 40% дешевле: 50→30, 125→75, 350→210 за монеты; 40→24, 100→60, 150→90 за ключи. Цена фиксируется в момент заказа.">
          <div style={{ marginBottom: 10 }}>
            <Chip on={sale} onClick={() => setSale((s) => !s)}>
              {sale ? 'скидка идёт' : 'скидки нет'}
            </Chip>
          </div>
          <StarsShop
            key={String(sale)}
            demo={[
              { id: 'coins_500', kind: 'coins', amount: 500, itemId: null, stars: sale ? 30 : 50, owned: false, ownedAny: false, oldStars: sale ? 50 : null },
              { id: 'coins_1500', kind: 'coins', amount: 1500, itemId: null, stars: sale ? 75 : 125, owned: false, ownedAny: false, oldStars: sale ? 125 : null },
              { id: 'coins_5000', kind: 'coins', amount: 5000, itemId: null, stars: sale ? 210 : 350, owned: false, ownedAny: false, oldStars: sale ? 350 : null },
              { id: 'keys_1', kind: 'keys', amount: 1, itemId: null, stars: sale ? 24 : 40, owned: false, ownedAny: false, oldStars: sale ? 40 : null },
              { id: 'keys_3', kind: 'keys', amount: 3, itemId: null, stars: sale ? 60 : 100, owned: false, ownedAny: false, oldStars: sale ? 100 : null },
              { id: 'keys_5', kind: 'keys', amount: 5, itemId: null, stars: sale ? 90 : 150, owned: false, ownedAny: false, oldStars: sale ? 150 : null },
            ]}
          />
        </Section>

        <Section n={7} title="Праздничные задания" about="Пока идёт событие, лёгкое задание недели берётся из пяти праздничных (одно на неделю, без повторов две недели подряд); остальные два задания — обычные. Награда 40–60 монет (обычное лёгкое — 20–30). На карточке метка «Праздничное».">
          {CHALLENGES.map((c, i) => (
            <div key={c.id} className="challenge-card pinned" style={{ '--tier-color': '#2FA84F', marginBottom: 8 } as React.CSSProperties}>
              <div className="challenge-head">
                <span className="challenge-tier-row">
                  <span className="challenge-tier-dot" style={{ background: '#2FA84F' }} />
                  <span className="challenge-tier-label">{tn('weekly.tierLight')}</span>
                  <span className="ny-challenge-tag">{tn('ny.challengeTag')}</span>
                  <span className="challenge-reward">
                    <CoinIcon size={16} />
                    {c.coins}
                  </span>
                </span>
                <span className="challenge-name">{c.name}</span>
                <span style={{ ...muted, fontSize: 12 }}>{c.about}</span>
                <span className="challenge-progress-track">
                  <span className="challenge-progress-fill" style={{ transform: `scaleX(${i === 0 ? 1 : 0})`, background: '#2FA84F' }} />
                </span>
              </div>
            </div>
          ))}
        </Section>

        <Section n={8} title="Лента и бот" about="31 декабря с 12:00 по Москве бот поздравляет всех (по 50 игроков в минуту, чтобы не перегрузить базу) с мини-итогами года; кнопка открывает «Мой год в RANGE».">
          <Bubble who="bot" text={tn('ny.tgGreeting', { catches: '333 улова', sectors: '68 секторов', species: 13 })} button={tn('ny.tgBtnYear')} />
          <Bubble who="bot" text={tn('ny.tgGreetingNew')} button={tn('ny.tgBtnYear')} />
          <p style={{ ...muted, fontSize: 12, margin: '4px 0 0' }}>Последнее — для тех, у кого в 2026 году не было уловов.</p>
        </Section>

        <Section n={9} title="Решения и числа" about="Что зашито в код и в черновики миграций (web/supabase-drafts/new-year-2027). 05.12.2026 подарочные сектора и медаль «Первая рыба 2027» убраны; прогон в откатываемой транзакции нужно повторить.">
          <Table
            rows={[
              ['Срок', 'С выкладки до конца 15 января 2027'],
              ['До выпуска', 'В базе всё видит только суперадмин'],
              ['Календарь', '27 дверец, 5–31 декабря; дверцы до выпуска не показываются; пропущенный день не догнать'],
              ['Скидка', '−40% на монеты и ключи за Звёзды, с выпуска до 15.01'],
              ['Магазин', 'Только до 15.01, не из бокса'],
              ['Задания', '5 праздничных, лёгкое задание недели'],
              ['Поздравление', '31.12, 12:00–13:59 по Москве'],
            ]}
          />
          <h3 style={{ fontSize: 14, fontWeight: 800, margin: '16px 0 6px' }}>Прогон на живой базе 04.12 (до удаления подарков и медали, всё откатилось)</h3>
          <Table
            rows={[
              ['До выпуска', 'Игрок ничего не видит, купить нельзя; суперадмин видит'],
              ['Выпуск', 'Включение и крон поздравления'],
              ['Календарь', 'День 1 +50; повтор и завтрашний — отказ; ключ, ×2 (множитель 2), скин; щит при полном запасе → 100'],
              ['Магазин', '«Снежинки» купились; «Игрушка» и после конца — «нет в продаже»; в боксе новогоднего нет'],
              ['Звёзды', '(04.12, до замены бонуса на скидку) 500 → 750; оплата после конца всё равно 750; комплект выдал 3 вещи и пресет'],
              ['Задания', 'Лёгкое — праздничное (ny_trofey)'],
              ['Права', 'Чужие данные и «Мой год» другого игрока недоступны'],
              ['Откат', 'Функции совпали с живыми, новые таблицы удалены'],
            ]}
          />
          <h3 style={{ fontSize: 14, fontWeight: 800, margin: '16px 0 6px' }}>Порядок запуска (после «применяй»)</h3>
          <ol style={{ fontSize: 13, lineHeight: 1.5, paddingLeft: 18, margin: 0 }}>
            <li>01_new_year.sql — всё новое в базе, видно только суперадмину.</li>
            <li>Код на сайт (коммит и пуш), проверка на телефоне суперадмином.</li>
            <li>02_release.sql — открыть всем: день 1 календаря, магазин, крон поздравления.</li>
            <li>После 16 января снять крон ny-greeting.</li>
          </ol>
        </Section>
      </div>

      {yearOpen && <YearRecapPlayer data={YEAR} userId={null} lang="ru" onClose={() => setYearOpen(false)} />}
      {yearTop && (
        <YearTopModal
          data={YEAR}
          userId={null}
          onWatch={() => {
            setYearTop(false)
            setYearOpen(true)
          }}
          onClose={() => setYearTop(false)}
        />
      )}
    </div>
  )
}

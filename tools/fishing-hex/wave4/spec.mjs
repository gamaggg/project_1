// Волна 4 (11.12.2026): города из плана владельца. Здесь то, что нужно инструментам секторов:
// граница (relation OSM), сколько км вокруг, приоритет воды и особые правила. Названия, страны, рыба —
// в web (lib/data/city.ts и др., генерирует wave4/gen_web.mjs из того же списка).
//
// rels      relation OSM границы города (несколько — объединяются: «Самара/Тольятти»)
// km        полоса вокруг города (по умолчанию 30); пруды — только в самом городе (core)
// coreAll   пруды во всей зоне (зона = сам город/округ, без полосы)
// box       [s, w, n, e]: только куски города с центром внутри (отбросить далёкие острова и анклавы)
// clip      граница страны (boundary_<clip>.geojson): полоса не уходит за неё
// exclude   границы соседних городов: их зону не занимаем
// priority  виды воды по главности
// reservoirOnly  озёра берём только водохранилища (Крым: солёные озёра без рыбы)
// canal     каналы — как реки (Ташкент, Самарканд, Ашхабад: каналы там главная вода)
// drop      воды по имени не брать (пограничная река: Чу у Бишкека, Буг у Бреста; арыки и коллекторы в Средней Азии)
// allowZones охранные зоны, где рыбачить можно (Прибайкальский нацпарк у Листвянки)
// sea       Каспий (в OSM «озеро») считаем морем по имени
import { W6 } from '../wave6/w6.mjs';
import { W7 } from '../wave7/w7.mjs';
export const W4 = {
  // ---------- часть 1 ----------
  crimea: { prefix: 'CR', rels: [3795586, 3788485], km: 2, coreAll: true, priority: ['sea', 'river', 'lake'], reservoirOnly: true },
  novoross: { prefix: 'CN', rels: [364545, 364548], km: 1, coreAll: true, exclude: ['boundary_anapa.geojson'], priority: ['sea', 'river', 'lake', 'pond'] },
  rostov: { prefix: 'CD', rels: [964255], priority: ['sea', 'river', 'lake', 'pond'] },
  stavropol: { prefix: 'CS', rels: [1030059], priority: ['river', 'lake', 'pond'] },
  makhachkala: { prefix: 'CM', rels: [1963798], box: [42.7, 47.1, 43.3, 47.9], priority: ['sea', 'river', 'lake', 'pond'], sea: /Каспийское море|Caspian Sea/ },
  astrakhan: { prefix: 'CA', rels: [1853865], priority: ['river', 'lake', 'pond'] },
  volgograd: { prefix: 'CV', rels: [1099982], priority: ['river', 'lake', 'pond'] },
  saratov: { prefix: 'CT', rels: [2725551], priority: ['river', 'lake', 'pond'] },
  samara: { prefix: 'CY', rels: [287507, 1345135], priority: ['river', 'lake', 'pond'] },
  ulyanovsk: { prefix: 'CU', rels: [1760251], priority: ['river', 'lake', 'pond'] },
  cheboksary: { prefix: 'CC', rels: [1810276], priority: ['river', 'lake', 'pond'] },
  voronezh: { prefix: 'CW', rels: [1144811], priority: ['river', 'lake', 'pond'] },
  ufa: { prefix: 'DU', rels: [398551], priority: ['river', 'lake', 'pond'] },
  perm: { prefix: 'DP', rels: [1084793], priority: ['river', 'lake', 'pond'] },
  ekb: { prefix: 'DE', rels: [1104258], priority: ['river', 'lake', 'pond'] },
  chelyabinsk: { prefix: 'DC', rels: [398407], priority: ['river', 'lake', 'pond'] },
  tyumen: { prefix: 'DT', rels: [897992], priority: ['river', 'lake', 'pond'] },
  petrozavodsk: { prefix: 'DK', rels: [1020358], priority: ['river', 'lake', 'pond'] },
  kaliningrad: { prefix: 'DB', rels: [331414], priority: ['sea', 'river', 'lake', 'pond'] },
  kutaisi: { prefix: 'FK', rels: [2024547], priority: ['river', 'lake', 'pond'] },
  // ---------- часть 2 ----------
  // Чу — граница с Казахстаном (пограничная зона).
  bishkek: { prefix: 'LB', rels: [8493930], priority: ['river', 'lake', 'pond'], drop: /^(Чу|Чүй|Chu|Шу)$/ },
  // Иссык-Куль целиком: берег озера (relation самого озера) + 3 км.
  issykkul: { prefix: 'LI', rels: [1082659], km: 3, coreAll: true, priority: ['lake', 'river'] },
  // Улан-Батор: граница города уже ~4700 км², полосы не надо.
  ulaanbaatar: { prefix: 'HU', rels: [270090], km: 0, coreAll: true, priority: ['river', 'lake', 'pond'] },
  tashkent: { prefix: 'LT', rels: [2216724], canal: true, priority: ['river', 'lake', 'pond'] , drop: /арык|ariq|aryk|коллектор|kollektor|collector|zovur|зовур|дренаж/i },
  samarkand: { prefix: 'LS', rels: [15589846], canal: true, priority: ['river', 'lake', 'pond'] , drop: /арык|ariq|aryk|коллектор|kollektor|collector|zovur|зовур|дренаж/i },
  dushanbe: { prefix: 'LD', rels: [7328360], priority: ['river', 'lake', 'pond'] },
  ashgabat: { prefix: 'LA', rels: [7328329], canal: true, priority: ['river', 'lake', 'pond'] , drop: /арык|ariq|aryk|коллектор|kollektor|collector|zovur|зовур|дренаж/i },
  // ---------- часть 3 ----------
  minsk: { prefix: 'WM', rels: [59195], priority: ['river', 'lake', 'pond'] },
  gomel: { prefix: 'WG', rels: [163244], priority: ['river', 'lake', 'pond'] },
  // Западный Буг — граница с Польшей (пограничная зона).
  brest: { prefix: 'WB', rels: [72615], priority: ['river', 'lake', 'pond'], drop: /^(Западный Буг|Заходні Буг|Буг|Bug|Zachodni Bug|Western Bug)$/ },
  chisinau: { prefix: 'WC', rels: [1748490], priority: ['river', 'lake', 'pond'] },
  riga: { prefix: 'XR', rels: [13048688, 13048687], km: 20, priority: ['sea', 'river', 'lake', 'pond'] },
  klaipeda: { prefix: 'XK', rels: [1713458], priority: ['sea', 'river', 'lake', 'pond'] },
  tallinn: { prefix: 'XT', rels: [2164745], priority: ['sea', 'river', 'lake', 'pond'] },
  narva: { prefix: 'XN', rels: [350429, 350501], km: 15, priority: ['sea', 'river', 'lake', 'pond'] },
  // Белград: граница города ~3200 км² (Дунай, Сава, озёра), полосы не надо.
  belgrade: { prefix: 'ZB', rels: [1677007], km: 0, priority: ['river', 'lake', 'pond'] },
  budva: { prefix: 'ZM', rels: [2319528, 2319526], km: 3, priority: ['sea', 'river', 'lake', 'pond'] },
  larnaca: { prefix: 'ZL', rels: [533154], km: 20, priority: ['sea', 'river', 'lake', 'pond'] },
  limassol: { prefix: 'ZP', rels: [3263730, 533386], km: 20, priority: ['sea', 'river', 'lake', 'pond'] },
  // ---------- Казахстан и Турция (дописаны после скачивания выгрузок) ----------
  almaty: { prefix: 'JA', rels: [2465058], priority: ['river', 'lake', 'pond'] },
  astana: { prefix: 'JN', rels: [3087155], priority: ['river', 'lake', 'pond'] },
  pavlodar: { prefix: 'JP', rels: [5501700], priority: ['river', 'lake', 'pond'] },
  ustkam: { prefix: 'JU', rels: [3389569], priority: ['river', 'lake', 'pond'] },
  shymkent: { prefix: 'JS', rels: [3389772], priority: ['river', 'lake', 'pond'] },
  aktau: { prefix: 'JK', rels: [5515125], priority: ['sea', 'river', 'lake', 'pond'], sea: /Каспийское море|Caspian Sea|Каспий теңізі/ },
  atyrau: { prefix: 'JT', rels: [3389541], priority: ['river', 'lake', 'pond', 'sea'], sea: /Каспийское море|Caspian Sea|Каспий теңізі/ },
  // Стамбул: граница провинции ~5300 км² (Босфор, Мраморное и Чёрное море, озёра), полосы не надо.
  istanbul: { prefix: 'ZI', rels: [223474], km: 0, priority: ['sea', 'river', 'lake', 'pond'] },
  // Анталья: провинция огромная — берём три городских района + 20 км.
  antalya: { prefix: 'ZA', rels: [1727535, 1727384, 1727470], km: 20, priority: ['sea', 'river', 'lake', 'pond'] },
  // ---------- Сибирь и Украина ----------
  omsk: { prefix: 'HO', rels: [1558108], priority: ['river', 'lake', 'pond'] },
  novosibirsk: { prefix: 'HN', rels: [1751445], priority: ['river', 'lake', 'pond'] },
  krasnoyarsk: { prefix: 'HK', rels: [1157393], priority: ['river', 'lake', 'pond'] },
  // Иркутск и Листвянка (решение владельца: Байкал только у Иркутска и Листвянки) + 25 км.
  // Прибайкальский нацпарк (protect_class 2) не снимаем: владелец решил, что у Листвянки играть можно.
  irkutsk: { prefix: 'HI', rels: [1430613, 4171900], km: 25, priority: ['lake', 'river', 'pond'], allowZones: /Прибайкальский/ },
  lviv: { prefix: 'WL', rels: [12219469], priority: ['river', 'lake', 'pond'] },
  dnipro: { prefix: 'WD', rels: [12617747], priority: ['river', 'lake', 'pond'] },
  kharkiv: { prefix: 'WK', rels: [3154746], priority: ['river', 'lake', 'pond'] },
  // ---------- волна 5 (14.12.2026): города вокруг Москвы ----------
  // Зона не заходит на Москву за А-108 (a108_ring.geojson: там сектора M…).
  tula: { prefix: 'DL', rels: [4775559], exclude: ['a108_ring.geojson', 'boundary_kaluga.geojson'], priority: ['river', 'lake', 'pond'] },
  kaluga: { prefix: 'DG', rels: [1235082], exclude: ['a108_ring.geojson'], priority: ['river', 'lake', 'pond'] },
  tver: { prefix: 'DV', rels: [369838], exclude: ['a108_ring.geojson'], priority: ['river', 'lake', 'pond'] },
  yaroslavl: { prefix: 'DY', rels: [1701436], exclude: ['a108_ring.geojson'], priority: ['river', 'lake', 'pond'] },
  ivanovo: { prefix: 'DI', rels: [543140], exclude: ['a108_ring.geojson'], priority: ['river', 'lake', 'pond'] },
  vladimir: { prefix: 'DW', rels: [389677], exclude: ['a108_ring.geojson'], priority: ['river', 'lake', 'pond'] },
  ryazan: { prefix: 'DR', rels: [1066115], exclude: ['a108_ring.geojson'], priority: ['river', 'lake', 'pond'] },
  // ---------- волна 6 (14.12.2026): 176 городов, данные в wave6/ ----------
  ...W6,
  ...W7, // волна 7 (18.12.2026)
}
